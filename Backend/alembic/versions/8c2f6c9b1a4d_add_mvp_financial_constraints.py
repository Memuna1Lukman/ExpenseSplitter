"""Add MVP financial integrity constraints and payment idempotency."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "8c2f6c9b1a4d"
down_revision: Union[str, Sequence[str], None] = "5d0ed1a7b263"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_unique_constraint("uq_group_member", "gMembers", ["group_id", "user_id"])
    op.create_unique_constraint("uq_expense_split_user", "splits", ["expense_id", "user_id"])
    op.create_check_constraint("ck_expense_amount_positive", "expense", "amount > 0")
    op.create_check_constraint("ck_split_amount_nonnegative", "splits", "amount_owed >= 0")
    op.create_check_constraint("ck_payment_amount_positive", "payments", "amount > 0")
    op.add_column("payments", sa.Column("idempotency_key", sa.String(), nullable=True))
    op.create_unique_constraint("uq_payment_idempotency_key", "payments", ["idempotency_key"])
    op.create_unique_constraint("uq_payment_provider_reference", "payments", ["provider", "provider_reference_id"])
    op.create_index("ix_payments_status", "payments", ["status"])


def downgrade() -> None:
    op.drop_index("ix_payments_status", table_name="payments")
    op.drop_constraint("uq_payment_provider_reference", "payments", type_="unique")
    op.drop_constraint("uq_payment_idempotency_key", "payments", type_="unique")
    op.drop_column("payments", "idempotency_key")
    op.drop_constraint("ck_payment_amount_positive", "payments", type_="check")
    op.drop_constraint("ck_split_amount_nonnegative", "splits", type_="check")
    op.drop_constraint("ck_expense_amount_positive", "expense", type_="check")
    op.drop_constraint("uq_expense_split_user", "splits", type_="unique")
    op.drop_constraint("uq_group_member", "gMembers", type_="unique")
