from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from decimal import Decimal
import uuid
from ..split_expense import outstanding_between
from .. import models, schemas, oauth
from ..database import get_db

router = APIRouter(prefix="/payments", tags=["Payments"])


def _outstanding(db: Session, payer_id: int, payee_id: int, group_id: int | None) -> Decimal:
    return outstanding_between(db, payer_id, payee_id, group_id)


def _lock_settlement_scope(db: Session, payer_id: int, payee_id: int, group_id: int | None):
    """Serialize settlement validation on PostgreSQL; SQLite remains functionally testable."""
    if group_id is not None:
        if not db.query(models.Groups).filter(models.Groups.id == group_id).with_for_update().first():
            raise HTTPException(status_code=404, detail="Group not found")
    else:
        db.query(models.Users.id).filter(models.Users.id.in_(sorted({payer_id, payee_id}))).order_by(models.Users.id).with_for_update().all()


def _validate_payment_target(payment, db, current_user):
    if payment.paid_to == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot pay yourself")
    if not db.query(models.Users.id).filter(models.Users.id == payment.paid_to).first():
        raise HTTPException(status_code=404, detail="Payee not found")
    if payment.expense_id is not None:
        expense = db.query(models.Expenses).filter(models.Expenses.id == payment.expense_id).first()
        if not expense or expense.group_id != payment.group_id or expense.paid_by != payment.paid_to:
            raise HTTPException(status_code=400, detail="Settlement expense does not match the payee and scope")
        if not db.query(models.ExpenseSplit.id).filter(models.ExpenseSplit.expense_id == expense.id, models.ExpenseSplit.user_id == current_user.id, models.ExpenseSplit.is_settled.is_(False)).first():
            raise HTTPException(status_code=400, detail="Settlement expense has no outstanding split for this payer")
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
                and existing.expense_id == payment.expense_id
            )
            if same_request and existing.status == "completed":
                return existing
            raise HTTPException(status_code=409, detail="Idempotency key was already consumed; use a new key for a new settlement")
    _lock_settlement_scope(db, current_user.id, payment.paid_to, payment.group_id)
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
        expense_id=payment.expense_id,
    )
    db.add(record)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if payment.idempotency_key:
            existing = db.query(models.Payments).filter(models.Payments.idempotency_key == payment.idempotency_key).first()
            if existing and existing.paid_by == current_user.id and existing.paid_to == payment.paid_to and existing.group_id == payment.group_id and existing.amount == payment.amount and existing.expense_id == payment.expense_id and existing.status == "completed":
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
