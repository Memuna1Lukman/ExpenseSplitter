from pathlib import Path
from decimal import Decimal
import re
from typing import List
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from .. import models, oauth, schemas
from ..config import settings
from ..database import get_db
from ..split_expense import calculate_splits


router = APIRouter(tags=["Expenses"], prefix="/expenses")
ALLOWED_RECEIPT_TYPES = {"image/jpeg", "image/png", "image/webp", "application/pdf"}
MAX_RECEIPT_BYTES = 5 * 1024 * 1024


def _friend_ids(user_id: int, db: Session) -> set[int]:
    rows = db.query(models.Friendships).filter(
        models.Friendships.status == "accepted",
        or_(models.Friendships.requester_id == user_id, models.Friendships.addressee_id == user_id),
    ).all()
    return {row.addressee_id if row.requester_id == user_id else row.requester_id for row in rows}


def _can_view(expense: models.Expenses, user_id: int, db: Session) -> bool:
    if expense.paid_by == user_id:
        return True
    if expense.group_id is not None:
        return db.query(models.GroupMembers.id).filter(
            models.GroupMembers.group_id == expense.group_id,
            models.GroupMembers.user_id == user_id,
        ).first() is not None
    return db.query(models.ExpenseSplit.id).filter(
        models.ExpenseSplit.expense_id == expense.id,
        models.ExpenseSplit.user_id == user_id,
    ).first() is not None


def _can_edit(expense: models.Expenses, user_id: int, db: Session) -> bool:
    if expense.paid_by == user_id:
        return True
    return expense.group_id is not None and db.query(models.Groups.id).filter(
        models.Groups.id == expense.group_id,
        models.Groups.created_by == user_id,
    ).first() is not None


def _validate_participants(group_id: int | None, payer_id: int, splits: list[schemas.SplitInput], db: Session):
    user_ids = [item.user_id for item in splits]
    if not user_ids or len(user_ids) != len(set(user_ids)):
        raise HTTPException(status_code=400, detail="Choose at least one unique participant")
    existing = {row[0] for row in db.query(models.Users.id).filter(models.Users.id.in_(user_ids)).all()}
    if existing != set(user_ids):
        raise HTTPException(status_code=400, detail="Every participant must be a valid user")
    if payer_id not in user_ids:
        raise HTTPException(status_code=400, detail="The payer must be a participant")
    if group_id is not None:
        allowed = {row[0] for row in db.query(models.GroupMembers.user_id).filter(
            models.GroupMembers.group_id == group_id,
            models.GroupMembers.user_id.in_(user_ids),
        ).all()}
        if allowed != set(user_ids):
            raise HTTPException(status_code=400, detail="Participants must belong to the group")
    else:
        allowed = _friend_ids(payer_id, db) | {payer_id}
        if not set(user_ids).issubset(allowed):
            raise HTTPException(status_code=400, detail="Direct expenses may only include accepted friends")


def _calculate_expense_splits(amount, split_type, splits, payer_id: int, group_id: int | None, db: Session):
    if not splits:
        query = db.query(models.GroupMembers.user_id).filter(models.GroupMembers.group_id == group_id)
        splits = [schemas.SplitInput(user_id=row[0]) for row in query.all()] if group_id else [schemas.SplitInput(user_id=payer_id)]
    _validate_participants(group_id, payer_id, splits, db)
    try:
        calculated = calculate_splits(amount, split_type or schemas.SplitType.equal, splits)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if sum(item["amount_owed"] for item in calculated) != amount:
        raise HTTPException(status_code=400, detail="Split amounts must equal the expense total")
    return calculated


def _get_splits(payload: schemas.CreateExpense, payer_id: int, group_id: int | None, db: Session):
    return _calculate_expense_splits(payload.amount, payload.split_type, payload.splits, payer_id, group_id, db)


def _reused_split_inputs(record: models.Expenses, amount, split_type, payer_id: int, group_id: int | None, db: Session):
    """Preserve existing participants when an edit omits an explicit split list."""
    if group_id != record.group_id:
        # A group change has a new participant boundary. Let the normal default
        # select every member of the destination group and validate the payer.
        return None

    existing = db.query(models.ExpenseSplit).filter(
        models.ExpenseSplit.expense_id == record.id
    ).order_by(models.ExpenseSplit.id).all()
    if not existing:
        return None
    user_ids = [row.user_id for row in existing]
    if payer_id not in user_ids:
        user_ids.append(payer_id)

    if split_type == schemas.SplitType.exact:
        old_total = sum((row.amount_owed for row in existing), Decimal("0"))
        values = []
        if old_total:
            rounded = [(row.amount_owed / old_total * amount).quantize(Decimal("0.01")) for row in existing]
            remainder = amount - sum(rounded, Decimal("0"))
            if rounded:
                rounded[-1] += remainder
            values = rounded
        else:
            values = [Decimal("0")] * len(existing)
        values += [Decimal("0")] * (len(user_ids) - len(values))
        return [schemas.SplitInput(user_id=user_id, value=value) for user_id, value in zip(user_ids, values)]

    if split_type == schemas.SplitType.percentage:
        values = [(row.amount_owed / record.amount * Decimal("100")) for row in existing] if record.amount else []
        if values:
            values[-1] = Decimal("100") - sum(values[:-1])
        values += [Decimal("0")] * (len(user_ids) - len(values))
        return [schemas.SplitInput(user_id=user_id, value=value) for user_id, value in zip(user_ids, values)]

    return [schemas.SplitInput(user_id=user_id) for user_id in user_ids]


def _build_expense_detail(expense: models.Expenses, db: Session) -> schemas.GetExpenseDetail:
    payer = db.query(models.Users).filter(models.Users.id == expense.paid_by).first()
    group = db.query(models.Groups).filter(models.Groups.id == expense.group_id).first() if expense.group_id else None
    split_outs = []
    for split in db.query(models.ExpenseSplit).filter(models.ExpenseSplit.expense_id == expense.id).all():
        user = db.query(models.Users).filter(models.Users.id == split.user_id).first()
        split_outs.append(schemas.SplitOut(
            user_id=split.user_id, amount_owed=split.amount_owed, is_settled=split.is_settled,
            username=user.username if user else None, email=user.email if user else None,
        ))
    return schemas.GetExpenseDetail(
        id=expense.id, group_id=expense.group_id, paid_by=expense.paid_by,
        paid_by_name=payer.username if payer else None, amount=expense.amount,
        description=expense.description, category=expense.category, split_type=expense.split_type,
        notes=expense.notes,
        currency=expense.currency, receipt_key=expense.receipt_key,
        created_at=expense.created_at, group_name=group.name if group else None, splits=split_outs,
    )


def _query_visible(user_id: int, db: Session):
    split_ids = db.query(models.ExpenseSplit.expense_id).filter(models.ExpenseSplit.user_id == user_id)
    return db.query(models.Expenses).filter(or_(models.Expenses.paid_by == user_id, models.Expenses.id.in_(split_ids)))


@router.get("/", response_model=schemas.ExpensePage)
def get_my_expenses(
    page: int = Query(1, ge=1), page_size: int = Query(25, ge=1, le=100),
    search: str | None = None, category: str | None = None,
    db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user),
):
    query = _query_visible(current_user.id, db)
    if search:
        query = query.filter(models.Expenses.description.ilike(f"%{search}%"))
    if category:
        query = query.filter(models.Expenses.category == category)
    total = query.with_entities(func.count(models.Expenses.id)).scalar() or 0
    items = query.order_by(models.Expenses.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return {"items": [_build_expense_detail(item, db) for item in items], "page": page, "page_size": page_size, "total": total}


@router.get("/{id}/expenses", response_model=List[schemas.GetExpenseDetail])
def list_group_expenses(id: int, db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    if not db.query(models.GroupMembers.id).filter(models.GroupMembers.group_id == id, models.GroupMembers.user_id == current_user.id).first():
        raise HTTPException(status_code=403, detail="Not a member of this group")
    return [_build_expense_detail(item, db) for item in db.query(models.Expenses).filter(models.Expenses.group_id == id).order_by(models.Expenses.created_at.desc()).all()]


@router.get("/{id}", response_model=schemas.GetExpenseDetail)
def get_expense(id: int, db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    expense = db.query(models.Expenses).filter(models.Expenses.id == id).first()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")
    if not _can_view(expense, current_user.id, db):
        raise HTTPException(status_code=403, detail="Not authorized")
    return _build_expense_detail(expense, db)


@router.post("/", response_model=schemas.GetExpenseDetail, status_code=status.HTTP_201_CREATED)
def create_expense(expense: schemas.CreateExpense, db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    if expense.group_id is not None and not db.query(models.GroupMembers.id).filter(models.GroupMembers.group_id == expense.group_id, models.GroupMembers.user_id == current_user.id).first():
        raise HTTPException(status_code=403, detail="Not a member of this group")
    calculated = _get_splits(expense, current_user.id, expense.group_id, db)
    record = models.Expenses(group_id=expense.group_id, paid_by=current_user.id, amount=expense.amount,
                             description=expense.description or "Expense", category=expense.category or "other",
                             split_type=(expense.split_type or schemas.SplitType.equal).value,
                             notes=expense.notes, currency=expense.currency.upper())
    db.add(record)
    db.flush()
    for item in calculated:
        db.add(models.ExpenseSplit(expense_id=record.id, user_id=item["user_id"], amount_owed=item["amount_owed"], is_settled=False))
    db.commit()
    db.refresh(record)
    return _build_expense_detail(record, db)


@router.patch("/{id}", response_model=schemas.GetExpenseDetail)
def update_expense(id: int, payload: schemas.UpdateExpense, db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    record = db.query(models.Expenses).filter(models.Expenses.id == id).with_for_update().first()
    if not record:
        raise HTTPException(status_code=404, detail="Expense not found")
    if not _can_edit(record, current_user.id, db):
        raise HTTPException(status_code=403, detail="Only the payer or group owner can edit this expense")
    if db.query(models.Payments.id).filter(models.Payments.expense_id == id, models.Payments.status == "completed").first():
        raise HTTPException(status_code=409, detail="Cancel the related settlement before changing this expense")
    fields = payload.model_fields_set
    payer_id = payload.paid_by if "paid_by" in fields else record.paid_by
    group_id = payload.group_id if "group_id" in fields else record.group_id
    amount = payload.amount if "amount" in fields else record.amount
    split_type = payload.split_type if "split_type" in fields else schemas.SplitType(record.split_type)
    if group_id is not None and not db.query(models.GroupMembers.id).filter(models.GroupMembers.group_id == group_id, models.GroupMembers.user_id == current_user.id).first():
        raise HTTPException(status_code=403, detail="Not a member of this group")
    if "splits" in fields and payload.splits is not None:
        split_inputs = payload.splits
    else:
        split_inputs = _reused_split_inputs(record, amount, split_type, payer_id, group_id, db)
    calculated = _calculate_expense_splits(amount, split_type, split_inputs, payer_id, group_id, db)
    record.group_id, record.paid_by, record.amount = group_id, payer_id, amount
    if "description" in fields:
        record.description = payload.description or "Expense"
    if "category" in fields:
        record.category = payload.category or "other"
    record.split_type = split_type.value
    if "notes" in fields:
        record.notes = payload.notes
    if "currency" in fields:
        record.currency = (payload.currency or record.currency).upper()
    db.query(models.ExpenseSplit).filter(models.ExpenseSplit.expense_id == id).delete(synchronize_session=False)
    for item in calculated:
        db.add(models.ExpenseSplit(expense_id=id, user_id=item["user_id"], amount_owed=item["amount_owed"], is_settled=False))
    db.commit()
    db.refresh(record)
    return _build_expense_detail(record, db)


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_expense(id: int, db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    record = db.query(models.Expenses).filter(models.Expenses.id == id).with_for_update().first()
    if not record:
        raise HTTPException(status_code=404, detail="Expense not found")
    if not _can_edit(record, current_user.id, db):
        raise HTTPException(status_code=403, detail="Only the payer or group owner can delete this expense")
    if db.query(models.Payments.id).filter(models.Payments.expense_id == id, models.Payments.status == "completed").first():
        raise HTTPException(status_code=409, detail="Cancel the related settlement before deleting this expense")
    db.delete(record)
    db.commit()


@router.post("/{id}/receipt", response_model=schemas.GetExpenseDetail)
async def upload_receipt(id: int, file: UploadFile = File(...), db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    record = db.query(models.Expenses).filter(models.Expenses.id == id).first()
    if not record or not _can_edit(record, current_user.id, db):
        raise HTTPException(status_code=403, detail="Not authorized")
    if file.content_type not in ALLOWED_RECEIPT_TYPES:
        raise HTTPException(status_code=400, detail="Only JPEG, PNG, WebP, or PDF receipts are supported")
    data = await file.read(MAX_RECEIPT_BYTES + 1)
    if len(data) > MAX_RECEIPT_BYTES:
        raise HTTPException(status_code=413, detail="Receipt must be 5 MB or smaller")
    signatures = {
        "image/jpeg": data.startswith(b"\xff\xd8\xff"),
        "image/png": data.startswith(b"\x89PNG\r\n\x1a\n"),
        "image/webp": len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP",
        "application/pdf": data.startswith(b"%PDF-")
    }
    if not signatures.get(file.content_type, False):
        raise HTTPException(status_code=400, detail="Receipt content does not match its declared file type")
    directory = Path(settings.upload_dir).resolve() / "receipts"
    directory.mkdir(parents=True, exist_ok=True)
    key = f"{uuid4().hex}"
    (directory / key).write_bytes(data)
    record.receipt_key = key
    db.commit()
    db.refresh(record)
    return _build_expense_detail(record, db)


@router.get("/{id}/receipt")
def get_receipt(id: int, db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    record = db.query(models.Expenses).filter(models.Expenses.id == id).first()
    if not record or not record.receipt_key or not _can_view(record, current_user.id, db):
        raise HTTPException(status_code=404, detail="Receipt not found")
    if not re.fullmatch(r"[a-f0-9]{32}", record.receipt_key):
        raise HTTPException(status_code=404, detail="Receipt not found")
    path = Path(settings.upload_dir).resolve() / "receipts" / record.receipt_key
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Receipt not found")
    return FileResponse(path)
