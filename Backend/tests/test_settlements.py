import os
from decimal import Decimal
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

os.environ.setdefault("DATABASE_HOSTNAME", "localhost")
os.environ.setdefault("DATABASE_NAME", "test")
os.environ.setdefault("DATABASE_USERNAME", "test")
os.environ.setdefault("DATABASE_PASSWORD", "test")
os.environ.setdefault("SECRET_KEY", "test")
os.environ.setdefault("ALGORITHM", "HS256")
os.environ.setdefault("ACCESS_TOKEN_EXPIRE_MINUTES", "30")
os.environ.setdefault("GEMINI_CLIENT_ID", "")
os.environ.setdefault("GEMINI_SECRET", "")
os.environ.setdefault("REDIRECT_URI", "http://localhost")
os.environ.setdefault("RESET_TOKEN_EXPIRE_MINUTES", "15")

from raw.database import Base
from raw import models, schemas
from raw.routes.payments import _validate_payment_target, record_manual_settlement
from raw.routes.groups import get_all_balances


@pytest.fixture
def db():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    session = sessionmaker(bind=engine)()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


def seed_users(db):
    users = [models.Users(username=f"user{i}", email=f"user{i}@example.com", password="hashed") for i in range(1, 4)]
    db.add_all(users)
    db.commit()
    return users


def test_personal_settlement_rejects_overpayment_and_replay_is_idempotent(db):
    payer, payee, attacker = seed_users(db)
    expense = models.Expenses(paid_by=payee.id, amount=Decimal("10.00"), description="Lunch", category="food", split_type="equal", currency="USD")
    db.add(expense)
    db.flush()
    db.add(models.ExpenseSplit(expense_id=expense.id, user_id=payer.id, amount_owed=Decimal("10.00"), is_settled=False))
    db.commit()

    with pytest.raises(HTTPException) as error:
        _validate_payment_target(schemas.ManualSettlement(paid_to=payee.id, amount=Decimal("10.01")), db, payer)
    assert error.value.status_code == 400

    request = schemas.ManualSettlement(paid_to=payee.id, amount=Decimal("4.00"), idempotency_key="personal-key")
    first = record_manual_settlement(request, db, payer)
    replay = record_manual_settlement(request, db, payer)
    assert first.id == replay.id

    with pytest.raises(HTTPException) as error:
        record_manual_settlement(request, db, attacker)
    assert error.value.status_code == 409

    with pytest.raises(HTTPException) as error:
        record_manual_settlement(
            schemas.ManualSettlement(paid_to=payee.id, amount=Decimal("7.00"), idempotency_key="conflicting-key"),
            db,
            payer,
        )
    assert error.value.status_code == 400


def test_group_settlement_cannot_exceed_group_balance(db):
    payer, payee, _ = seed_users(db)
    group = models.Groups(name="Trip", created_by=payee.id)
    db.add(group)
    db.flush()
    db.add_all([
        models.GroupMembers(group_id=group.id, user_id=payer.id),
        models.GroupMembers(group_id=group.id, user_id=payee.id),
    ])
    expense = models.Expenses(group_id=group.id, paid_by=payee.id, amount=Decimal("12.00"), description="Taxi", category="travel", split_type="equal", currency="USD")
    db.add(expense)
    db.flush()
    db.add(models.ExpenseSplit(expense_id=expense.id, user_id=payer.id, amount_owed=Decimal("12.00"), is_settled=False))
    db.commit()

    with pytest.raises(HTTPException) as error:
        record_manual_settlement(schemas.ManualSettlement(group_id=group.id, paid_to=payee.id, amount=Decimal("12.01")), db, payer)
    assert error.value.status_code == 400

    settlement = record_manual_settlement(
        schemas.ManualSettlement(group_id=group.id, paid_to=payee.id, amount=Decimal("12.00"), idempotency_key="group-key"),
        db,
        payer,
    )
    assert settlement.status == "completed"


def test_canceled_settlement_key_cannot_be_reused(db):
    payer, payee, _ = seed_users(db)
    expense = models.Expenses(paid_by=payee.id, amount=Decimal("10.00"), description="Lunch", category="food", split_type="equal", currency="USD")
    db.add(expense); db.flush()
    db.add(models.ExpenseSplit(expense_id=expense.id, user_id=payer.id, amount_owed=Decimal("10.00"), is_settled=False)); db.commit()
    request = schemas.ManualSettlement(paid_to=payee.id, amount=Decimal("10.00"), idempotency_key="cancel-key")
    payment = record_manual_settlement(request, db, payer)
    payment.status = "cancelled"; db.commit()
    with pytest.raises(HTTPException) as error:
        record_manual_settlement(request, db, payer)
    assert error.value.status_code == 409
    fresh = record_manual_settlement(schemas.ManualSettlement(paid_to=payee.id, amount=Decimal("10.00"), idempotency_key="fresh-key"), db, payer)
    assert fresh.id != payment.id


def test_reverse_payment_offsets_direct_balance_and_cancel_restores_it(db):
    payer, payee, _ = seed_users(db)
    expense = models.Expenses(paid_by=payee.id, amount=Decimal("10.00"), description="Lunch", category="food", split_type="equal", currency="USD")
    db.add(expense); db.flush(); db.add(models.ExpenseSplit(expense_id=expense.id, user_id=payer.id, amount_owed=Decimal("10.00"), is_settled=False)); db.commit()
    db.add(models.Payments(paid_by=payee.id, paid_to=payer.id, amount=Decimal("3.00"), provider="manual", provider_reference_id="reverse", status="completed")); db.commit()
    assert _validate_payment_target(schemas.ManualSettlement(paid_to=payee.id, amount=Decimal("7.00")), db, payer) is None
    reverse = db.query(models.Payments).filter_by(provider_reference_id="reverse").one(); reverse.status = "cancelled"; db.commit()
    with pytest.raises(HTTPException):
        _validate_payment_target(schemas.ManualSettlement(paid_to=payee.id, amount=Decimal("10.01")), db, payer)


def test_all_balances_keep_direct_and_group_settlements_in_separate_scopes(db):
    payer, payee, _ = seed_users(db)
    group = models.Groups(name="Trip", created_by=payee.id)
    db.add(group); db.flush()
    db.add_all([
        models.GroupMembers(group_id=group.id, user_id=payer.id),
        models.GroupMembers(group_id=group.id, user_id=payee.id),
    ])
    direct = models.Expenses(paid_by=payee.id, amount=Decimal("5.00"), description="Lunch", category="food", split_type="equal", currency="USD")
    group_expense = models.Expenses(group_id=group.id, paid_by=payee.id, amount=Decimal("7.00"), description="Taxi", category="travel", split_type="equal", currency="USD")
    db.add_all([direct, group_expense]); db.flush()
    db.add_all([
        models.ExpenseSplit(expense_id=direct.id, user_id=payer.id, amount_owed=Decimal("5.00"), is_settled=False),
        models.ExpenseSplit(expense_id=group_expense.id, user_id=payer.id, amount_owed=Decimal("7.00"), is_settled=False),
    ]); db.commit()

    balances = get_all_balances(db, payer)
    assert {(item["from_user"], item["to_user"], item["group_id"], item["amount"]) for item in balances} == {
        (payer.id, payee.id, None, Decimal("5.00")),
        (payer.id, payee.id, group.id, Decimal("7.00")),
    }

    with pytest.raises(HTTPException) as error:
        record_manual_settlement(schemas.ManualSettlement(amount=Decimal("7.00"), paid_to=payee.id), db, payer)
    assert error.value.status_code == 400
