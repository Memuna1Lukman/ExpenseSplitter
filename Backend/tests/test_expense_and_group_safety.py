from decimal import Decimal

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from raw import models, schemas
from raw.database import Base
from raw.routes.expenses import update_expense
from raw.routes.groups import leave_group, remove_member
from raw.routes.payments import record_manual_settlement
from raw.routes.auth import _google_username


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


def seed_group(db):
    users = [models.Users(username=f"member{i}", email=f"member{i}@example.com", password="hashed") for i in range(1, 5)]
    db.add_all(users)
    db.flush()
    group = models.Groups(name="Trip", created_by=users[0].id)
    db.add(group)
    db.flush()
    db.add_all([models.GroupMembers(group_id=group.id, user_id=user.id) for user in users])
    db.commit()
    return users, group


def test_update_expense_payer_change_preserves_existing_participants(db):
    users, group = seed_group(db)
    expense = models.Expenses(group_id=group.id, paid_by=users[0].id, amount=Decimal("10.00"), description="Taxi", category="travel", split_type="equal", currency="USD")
    db.add(expense)
    db.flush()
    db.add_all([
        models.ExpenseSplit(expense_id=expense.id, user_id=users[0].id, amount_owed=Decimal("5.00"), is_settled=False),
        models.ExpenseSplit(expense_id=expense.id, user_id=users[1].id, amount_owed=Decimal("5.00"), is_settled=False),
    ])
    db.commit()

    updated = update_expense(
        expense.id,
        schemas.UpdateExpense(paid_by=users[2].id),
        db,
        users[0],
    )

    assert updated.paid_by == users[2].id
    assert {split.user_id for split in db.query(models.ExpenseSplit).filter_by(expense_id=expense.id)} == {users[0].id, users[1].id, users[2].id}
    assert sum((split.amount_owed for split in db.query(models.ExpenseSplit).filter_by(expense_id=expense.id)), Decimal("0")) == Decimal("10.00")


def test_update_expense_explicit_splits_must_include_new_payer(db):
    users, group = seed_group(db)
    expense = models.Expenses(group_id=group.id, paid_by=users[0].id, amount=Decimal("10.00"), description="Dinner", category="food", split_type="equal", currency="USD")
    db.add(expense); db.flush()
    db.add(models.ExpenseSplit(expense_id=expense.id, user_id=users[0].id, amount_owed=Decimal("5.00"), is_settled=False)); db.commit()

    with pytest.raises(HTTPException, match="payer"):
        update_expense(
            expense.id,
            schemas.UpdateExpense(paid_by=users[2].id, splits=[schemas.SplitInput(user_id=users[0].id)]),
            db,
            users[0],
        )


def test_update_expense_split_type_recalculates_preserved_participants(db):
    users, group = seed_group(db)
    expense = models.Expenses(group_id=group.id, paid_by=users[0].id, amount=Decimal("10.00"), description="Dinner", category="food", split_type="exact", currency="USD")
    db.add(expense); db.flush()
    db.add_all([
        models.ExpenseSplit(expense_id=expense.id, user_id=users[0].id, amount_owed=Decimal("6.00"), is_settled=False),
        models.ExpenseSplit(expense_id=expense.id, user_id=users[1].id, amount_owed=Decimal("4.00"), is_settled=False),
    ]); db.commit()

    update_expense(expense.id, schemas.UpdateExpense(split_type=schemas.SplitType.percentage), db, users[0])

    splits = db.query(models.ExpenseSplit).filter_by(expense_id=expense.id).order_by(models.ExpenseSplit.user_id).all()
    assert [(split.user_id, split.amount_owed) for split in splits] == [(users[0].id, Decimal("6.00")), (users[1].id, Decimal("4.00"))]


def test_update_expense_group_change_without_splits_uses_destination_members(db):
    users, group = seed_group(db)
    destination = models.Groups(name="Other trip", created_by=users[0].id)
    db.add(destination); db.flush()
    db.add(models.GroupMembers(group_id=destination.id, user_id=users[0].id))
    db.add(models.GroupMembers(group_id=destination.id, user_id=users[2].id)); db.commit()
    expense = models.Expenses(group_id=group.id, paid_by=users[0].id, amount=Decimal("10.00"), description="Taxi", category="travel", split_type="equal", currency="USD")
    db.add(expense); db.flush()
    db.add(models.ExpenseSplit(expense_id=expense.id, user_id=users[0].id, amount_owed=Decimal("5.00"), is_settled=False)); db.commit()

    update_expense(expense.id, schemas.UpdateExpense(group_id=destination.id), db, users[0])

    splits = db.query(models.ExpenseSplit).filter_by(expense_id=expense.id).all()
    assert {split.user_id for split in splits} == {users[0].id, users[2].id}
    assert sum((split.amount_owed for split in splits), Decimal("0")) == Decimal("10.00")


def test_group_member_removal_blocks_open_financial_obligations_then_allows_settled_member(db):
    users, group = seed_group(db)
    expense = models.Expenses(group_id=group.id, paid_by=users[0].id, amount=Decimal("10.00"), description="Room", category="rent", split_type="equal", currency="USD")
    db.add(expense); db.flush()
    db.add(models.ExpenseSplit(expense_id=expense.id, user_id=users[1].id, amount_owed=Decimal("10.00"), is_settled=False)); db.commit()

    with pytest.raises(HTTPException) as error:
        remove_member(group.id, users[1].id, db, users[0])
    assert error.value.status_code == 409
    assert db.query(models.GroupMembers).filter_by(group_id=group.id, user_id=users[1].id).first()

    db.query(models.ExpenseSplit).filter_by(expense_id=expense.id, user_id=users[1].id).update({"is_settled": True})
    db.commit()
    remove_member(group.id, users[1].id, db, users[0])
    assert not db.query(models.GroupMembers).filter_by(group_id=group.id, user_id=users[1].id).first()


def test_group_member_removal_accepts_completed_payment_as_settlement(db):
    users, group = seed_group(db)
    expense = models.Expenses(group_id=group.id, paid_by=users[0].id, amount=Decimal("10.00"), description="Room", category="rent", split_type="equal", currency="USD")
    db.add(expense); db.flush()
    db.add(models.ExpenseSplit(expense_id=expense.id, user_id=users[1].id, amount_owed=Decimal("10.00"), is_settled=False)); db.commit()

    record_manual_settlement(
        schemas.ManualSettlement(group_id=group.id, paid_to=users[0].id, amount=Decimal("10.00"), expense_id=expense.id),
        db, users[1],
    )
    remove_member(group.id, users[1].id, db, users[0])
    assert not db.query(models.GroupMembers).filter_by(group_id=group.id, user_id=users[1].id).first()


def test_member_leave_blocks_open_obligation_and_owner_cannot_leave(db):
    users, group = seed_group(db)
    expense = models.Expenses(group_id=group.id, paid_by=users[0].id, amount=Decimal("8.00"), description="Bus", category="travel", split_type="equal", currency="USD")
    db.add(expense); db.flush()
    db.add(models.ExpenseSplit(expense_id=expense.id, user_id=users[1].id, amount_owed=Decimal("8.00"), is_settled=False)); db.commit()

    with pytest.raises(HTTPException) as error:
        leave_group(group.id, db, users[1])
    assert error.value.status_code == 409

    with pytest.raises(HTTPException) as error:
        leave_group(group.id, db, users[0])
    assert error.value.status_code == 400

    db.query(models.ExpenseSplit).filter_by(expense_id=expense.id, user_id=users[1].id).update({"is_settled": True})
    db.commit()
    leave_group(group.id, db, users[1])
    assert not db.query(models.GroupMembers).filter_by(group_id=group.id, user_id=users[1].id).first()


def test_google_username_collision_keeps_display_name(db):
    db.add(models.Users(username="Alex Morgan", email="first@example.com", password="hashed")); db.commit()
    first = _google_username("Alex Morgan", "second@example.com", db)
    db.add(models.Users(username=first, email="second@example.com", password="hashed")); db.commit()
    second = _google_username("Alex Morgan", "third@example.com", db)
    assert first == "Alex Morgan (2)"
    assert second == "Alex Morgan (3)"
