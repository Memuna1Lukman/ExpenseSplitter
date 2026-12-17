import os

for key, value in {
    "DATABASE_HOSTNAME": "localhost", "DATABASE_NAME": "test", "DATABASE_USERNAME": "test",
    "DATABASE_PASSWORD": "test", "SECRET_KEY": "test", "ALGORITHM": "HS256",
    "ACCESS_TOKEN_EXPIRE_MINUTES": "30", "GEMINI_CLIENT_ID": "", "GEMINI_SECRET": "",
    "REDIRECT_URI": "http://localhost", "RESET_TOKEN_EXPIRE_MINUTES": "15",
}.items():
    os.environ.setdefault(key, value)

from decimal import Decimal

from raw.schemas import SplitInput, SplitType
from raw.split_expense import calculate_splits
from raw.split_expense import simplify_balances


def test_equal_splits_allocate_remainder_cents_exactly():
    result = calculate_splits(Decimal("10.00"), SplitType.equal, [SplitInput(user_id=1), SplitInput(user_id=2), SplitInput(user_id=3)])
    assert [row["amount_owed"] for row in result] == [Decimal("3.34"), Decimal("3.33"), Decimal("3.33")]
    assert sum(row["amount_owed"] for row in result) == Decimal("10.00")


def test_percentage_splits_round_to_total():
    result = calculate_splits(Decimal("10.00"), SplitType.percentage, [
        SplitInput(user_id=1, value=Decimal("33.33")),
        SplitInput(user_id=2, value=Decimal("33.33")),
        SplitInput(user_id=3, value=Decimal("33.34")),
    ])
    assert sum(row["amount_owed"] for row in result) == Decimal("10.00")


def test_exact_split_rejects_mismatch():
    try:
        calculate_splits(Decimal("10.00"), SplitType.exact, [SplitInput(user_id=1, value=Decimal("9.99"))])
    except ValueError as error:
        assert "don't sum" in str(error)
    else:
        raise AssertionError("mismatched exact split was accepted")


def test_debt_simplification_handles_cycles_and_cancels_reverse_debts():
    result = simplify_balances({(1, 2): Decimal("10.00"), (2, 3): Decimal("10.00"), (3, 1): Decimal("10.00")})
    assert result == []
    result = simplify_balances({(1, 2): Decimal("10.00"), (2, 1): Decimal("3.00"), (3, 2): Decimal("7.00")})
    assert result == [
        {"from_user": 1, "to_user": 2, "amount": Decimal("7.00")},
        {"from_user": 3, "to_user": 2, "amount": Decimal("7.00")},
    ]
