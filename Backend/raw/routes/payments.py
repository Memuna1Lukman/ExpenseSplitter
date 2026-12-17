from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from decimal import Decimal
import uuid
from ..split_expense import get_group_balances
from .. import models, schemas, oauth
from ..database import get_db

router = APIRouter(prefix="/payments", tags=["Payments"])


def _outstanding(db: Session, payer_id: int, payee_id: int, group_id: int | None) -> Decimal:
    if group_id is not None:
        net = get_group_balances(group_id, db)
        return max(Decimal("0"), net.get((payer_id, payee_id), Decimal("0")))
    owed = db.query(models.ExpenseSplit, models.Expenses).join(
        models.Expenses, models.ExpenseSplit.expense_id == models.Expenses.id
    ).filter(
        models.Expenses.group_id.is_(None),
        models.ExpenseSplit.user_id == payer_id,
    ).all()
    total = sum((split.amount_owed for split, expense in owed if expense.paid_by == payee_id), Decimal("0"))
    paid = db.query(models.Payments).filter(
        models.Payments.group_id.is_(None),
        models.Payments.paid_by == payer_id,
        models.Payments.paid_to == payee_id,
        models.Payments.status == "completed",
    ).with_entities(models.Payments.amount).all()
    return max(Decimal("0"), total - sum((row[0] for row in paid), Decimal("0")))


def _validate_payment_target(payment, db, current_user):
    if payment.paid_to == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot pay yourself")
    if not db.query(models.Users.id).filter(models.Users.id == payment.paid_to).first():
        raise HTTPException(status_code=404, detail="Payee not found")
    if payment.group_id is not None:
        members = db.query(models.GroupMembers.user_id).filter(models.GroupMembers.group_id == payment.group_id).all()
        member_ids = {row[0] for row in members}
        if current_user.id not in member_ids or payment.paid_to not in member_ids:
            raise HTTPException(status_code=403, detail="Both users must belong to the group")
        outstanding = _outstanding(db, current_user.id, payment.paid_to, payment.group_id)
        if payment.amount > outstanding:
            raise HTTPException(status_code=400, detail="Settlement exceeds the outstanding balance")
    else:
        outstanding = _outstanding(db, current_user.id, payment.paid_to, None)
        if payment.amount > outstanding:
            raise HTTPException(status_code=400, detail="Settlement exceeds the outstanding direct balance")
    if payment.amount <= 0:
        raise HTTPException(status_code=400, detail="Settlement amount must be positive")



@router.post("/manual", response_model=schemas.PaymentOut, status_code=status.HTTP_201_CREATED)
def record_manual_settlement(
    payment: schemas.ManualSettlement,
    db: Session = Depends(get_db),
    current_user: models.Users = Depends(oauth.get_current_user),
):
    if payment.idempotency_key:
        existing = db.query(models.Payments).filter(models.Payments.idempotency_key == payment.idempotency_key).first()
        if existing:
            same_request = (
                existing.paid_by == current_user.id
                and existing.paid_to == payment.paid_to
                and existing.group_id == payment.group_id
                and existing.amount == payment.amount
            )
            if same_request:
                return existing
            raise HTTPException(status_code=409, detail="Idempotency key was already used for another settlement request")
    _validate_payment_target(payment, db, current_user)
    record = models.Payments(
        group_id=payment.group_id,
        paid_by=current_user.id,
        paid_to=payment.paid_to,
        amount=payment.amount,
        provider="manual",
        provider_reference_id=f"manual-{uuid.uuid4()}",
        status="completed",
        idempotency_key=payment.idempotency_key,
    )
    db.add(record)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if payment.idempotency_key:
            existing = db.query(models.Payments).filter(models.Payments.idempotency_key == payment.idempotency_key).first()
            if existing and existing.paid_by == current_user.id and existing.paid_to == payment.paid_to and existing.group_id == payment.group_id and existing.amount == payment.amount:
                return existing
        raise HTTPException(status_code=409, detail="This settlement request was already processed")
    db.refresh(record)
    return record


@router.get("/", response_model=schemas.SettlementPage)
def list_settlements(page: int = Query(1, ge=1), page_size: int = Query(25, ge=1, le=100), db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    query = db.query(models.Payments).filter((models.Payments.paid_by == current_user.id) | (models.Payments.paid_to == current_user.id))
    total = query.count()
    items = query.order_by(models.Payments.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return {"items": items, "page": page, "page_size": page_size, "total": total}


@router.delete("/{payment_id}", status_code=status.HTTP_204_NO_CONTENT)
def cancel_settlement(payment_id: int, db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    payment = db.query(models.Payments).filter(models.Payments.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Settlement not found")
    if current_user.id not in (payment.paid_by, payment.paid_to):
        raise HTTPException(status_code=403, detail="Not authorized")
    if payment.provider != "manual" or payment.status != "completed":
        raise HTTPException(status_code=400, detail="Only completed manual settlements can be cancelled")
    payment.status = "cancelled"
    db.commit()


@router.get("/{payment_id}", response_model=schemas.PaymentOut)
def get_payment(payment_id: int, db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    payment = db.query(models.Payments).filter(models.Payments.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    if current_user.id not in (payment.paid_by, payment.paid_to):
        raise HTTPException(status_code=403, detail="Not authorized to view this payment")
    return payment
