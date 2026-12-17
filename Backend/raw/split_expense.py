from decimal import Decimal, ROUND_HALF_UP
from typing import List
from . import schemas, models
from collections import defaultdict
from sqlalchemy.orm import Session
from .database import get_db
from fastapi import Depends


def _balance_ledger(db: Session, group_id: int | None):
    """Return unsettled expense debt minus completed payments only."""
    net = defaultdict(Decimal)
    splits = db.query(models.ExpenseSplit, models.Expenses).join(
        models.Expenses, models.ExpenseSplit.expense_id == models.Expenses.id
    ).filter(models.Expenses.group_id == group_id, models.ExpenseSplit.is_settled.is_(False)).all()
    for split, expense in splits:
        if split.user_id != expense.paid_by:
            net[(split.user_id, expense.paid_by)] += split.amount_owed
    payments = db.query(models.Payments).filter(
        models.Payments.group_id == group_id, models.Payments.status == "completed"
    ).all()
    for payment in payments:
        net[(payment.paid_by, payment.paid_to)] -= payment.amount
    return net


def outstanding_between(db: Session, payer_id: int, payee_id: int, group_id: int | None) -> Decimal:
    net = _balance_ledger(db, group_id)
    return max(Decimal("0"), net[(payer_id, payee_id)] - net[(payee_id, payer_id)])


def calculate_splits(amount:Decimal,split_type:schemas.SplitType,splits:List[schemas.SplitInput])->List[dict]:
    n = len(splits)
    if n == 0:
        return []
    if split_type == schemas.SplitType.equal:
        base_share = (amount/n).quantize(Decimal("0.01"),rounding=ROUND_HALF_UP)
        remainder_cents = int((amount * 100) - (base_share * 100 * n))

        results = []
        for i, s in enumerate(splits):
            share = base_share
            if i < remainder_cents:
                share += Decimal("0.01")
            results.append({"user_id": s.user_id, "amount_owed": share})
        return results
    elif split_type == schemas.SplitType.exact:
        total = sum((s.value or Decimal("0")) for s in splits)
        if total != amount:
            raise ValueError(f"Exact amounts ({total}) don't sum to total expense ({amount})")
        return [{"user_id": s.user_id, "amount_owed": (s.value or Decimal("0")).quantize(Decimal("0.01"))} for s in splits]
    elif split_type == schemas.SplitType.percentage:
        total = sum((s.value or Decimal("0")) for s in splits)
        if total != 100:
            raise ValueError(f"Percentages sum to {total}, must be 100")
        raw = [(amount * (s.value or Decimal("0")) / 100) for s in splits]
        rounded = [value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP) for value in raw]
        remainder_cents = int((amount - sum(rounded)) * 100)
        step = 1 if remainder_cents > 0 else -1
        for index in range(abs(remainder_cents)):
            rounded[index % n] += Decimal("0.01") * step
        return [{"user_id": s.user_id, "amount_owed": rounded[i]} for i, s in enumerate(splits)]



def get_group_balances(group_id:int,db:Session = Depends(get_db)):
    return _balance_ledger(db, group_id)


def get_personal_balances(user_id: int, db: Session) -> dict:
    return {key: value for key, value in _balance_ledger(db, None).items() if user_id in key}

def simplify_balances(net: dict) -> list[dict]:
    totals = defaultdict(Decimal)
    for (ower, creditor), amount in net.items():
        if amount <= 0:
            continue
        totals[ower] -= amount
        totals[creditor] += amount

    debtors = [[user, -amount] for user, amount in totals.items() if amount < 0]
    creditors = [[user, amount] for user, amount in totals.items() if amount > 0]
    debtors.sort(key=lambda item: item[1], reverse=True)
    creditors.sort(key=lambda item: item[1], reverse=True)
    result = []
    debtor_index = creditor_index = 0
    while debtor_index < len(debtors) and creditor_index < len(creditors):
        amount = min(debtors[debtor_index][1], creditors[creditor_index][1]).quantize(Decimal("0.01"))
        if amount > 0:
            result.append({"from_user": debtors[debtor_index][0], "to_user": creditors[creditor_index][0], "amount": amount})
        debtors[debtor_index][1] -= amount
        creditors[creditor_index][1] -= amount
        if debtors[debtor_index][1] <= Decimal("0.00"):
            debtor_index += 1
        if creditors[creditor_index][1] <= Decimal("0.00"):
            creditor_index += 1
    return result
