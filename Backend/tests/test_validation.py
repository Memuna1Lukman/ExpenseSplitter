import pytest
from pydantic import ValidationError

from raw.schemas import CreateExpense, SplitInput, SplitType, UserCreate


def test_signup_requires_a_strong_password():
    with pytest.raises(ValidationError):
        UserCreate(username="person", email="person@example.com", password="weakpass")


def test_exact_and_percentage_splits_require_values():
    with pytest.raises(ValidationError):
        CreateExpense(amount="10.00", split_type=SplitType.exact, splits=[SplitInput(user_id=1)])
    with pytest.raises(ValidationError):
        CreateExpense(amount="10.00", split_type=SplitType.percentage, splits=[SplitInput(user_id=1, value=101)])
