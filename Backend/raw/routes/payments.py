from fastapi import APIRouter, Depends, HTTPException, status
import httpx
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from decimal import Decimal
import uuid
from ..split_expense import get_group_balances
from .. import models, schemas, oauth, momo_client
from ..database import get_db

router = APIRouter(prefix="/payments", tags=["Payments"])


def _outstanding(db: Session, payer_id: int, payee_id: int, group_id: int | None) -> Decimal:
    if group_id is not None:
        net = get_group_balances(group_id, db)
        return max(Decimal("0"), net.get((payer_id, payee_id), Decimal("0")) - net.get((payee_id, payer_id), Decimal("0")))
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
    if payment.group_id is not None:
        members = db.query(models.GroupMembers.user_id).filter(models.GroupMembers.group_id == payment.group_id).all()
        member_ids = {row[0] for row in members}
        if current_user.id not in member_ids or payment.paid_to not in member_ids:
            raise HTTPException(status_code=403, detail="Both users must belong to the group")
        outstanding = _outstanding(db, current_user.id, payment.paid_to, payment.group_id)
        if payment.amount > outstanding:
            raise HTTPException(status_code=400, detail="Settlement exceeds the outstanding balance")



@router.post("/momo/initiate", response_model=schemas.PaymentOut, status_code=status.HTTP_201_CREATED)
async def initiate_momo_payment(
    payment: schemas.InitiateMomoPayment,
    db: Session = Depends(get_db),
    current_user: models.Users = Depends(oauth.get_current_user)
):
    payee = db.query(models.Users).filter(models.Users.id == payment.paid_to).first()
    if not payee:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payee not found")
    _validate_payment_target(payment, db, current_user)
    if payment.idempotency_key:
        existing = db.query(models.Payments).filter(models.Payments.idempotency_key == payment.idempotency_key).first()
        if existing:
            return existing
    try:
        reference_id = await momo_client.request_to_pay(
            amount=str(payment.amount),
            phone_number=payment.phone_number,
            payer_message="Settling up on ExpenseSplitter",
            payee_note=payment.note or "Settlement"
        )
    except httpx.HTTPError as e:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="MoMo provider request failed") from e
    new_payment = models.Payments(
        group_id=payment.group_id,
        paid_by=current_user.id,
        paid_to=payment.paid_to,
        amount=payment.amount,
        provider="momo",
        provider_reference_id=reference_id,
        status="pending",
        idempotency_key=payment.idempotency_key,
    )
    db.add(new_payment)
    db.commit()
    db.refresh(new_payment)
    return new_payment


@router.get("/momo/status/{payment_id}", response_model=schemas.PaymentOut)
async def check_momo_payment(
    payment_id: int,
    db: Session = Depends(get_db),
    current_user: models.Users = Depends(oauth.get_current_user)
):
    payment = db.query(models.Payments).filter(models.Payments.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found")
    if payment.paid_by != current_user.id and payment.paid_to != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to view this payment")
    if payment.provider != "momo" or not payment.provider_reference_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Not a MoMo payment")
    try:
        result = await momo_client.check_payment_status(payment.provider_reference_id)
    except httpx.HTTPError as e:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="MoMo status check failed") from e
    
    momo_status = result.get("status")
    if momo_status == "SUCCESSFUL":
        payment.status = "completed"
    elif momo_status in ("FAILED", "REJECTED", "TIMEOUT"):
        payment.status = "failed"

    db.commit()
    db.refresh(payment)
    return payment


@router.post("/manual", response_model=schemas.PaymentOut, status_code=status.HTTP_201_CREATED)
def record_manual_settlement(
    payment: schemas.ManualSettlement,
    db: Session = Depends(get_db),
    current_user: models.Users = Depends(oauth.get_current_user),
):
    if payment.idempotency_key:
        existing = db.query(models.Payments).filter(models.Payments.idempotency_key == payment.idempotency_key).first()
        if existing:
            return existing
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
            if existing:
                return existing
        raise HTTPException(status_code=409, detail="This settlement request was already processed")
    db.refresh(record)
    return record


@router.get("/{payment_id}", response_model=schemas.PaymentOut)
def get_payment(payment_id: int, db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    payment = db.query(models.Payments).filter(models.Payments.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    if current_user.id not in (payment.paid_by, payment.paid_to):
        raise HTTPException(status_code=403, detail="Not authorized to view this payment")
    return payment
