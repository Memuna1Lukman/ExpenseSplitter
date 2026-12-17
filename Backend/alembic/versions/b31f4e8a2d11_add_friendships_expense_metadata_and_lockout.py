"""Add friendships, expense metadata, and account lockout fields."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b31f4e8a2d11"
down_revision: Union[str, Sequence[str], None] = "8c2f6c9b1a4d"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("failed_login_attempts", sa.Integer(), server_default="0", nullable=False))
    op.add_column("users", sa.Column("locked_until", sa.DateTime(timezone=True), nullable=True))
    op.add_column("users", sa.Column("auth_version", sa.Integer(), server_default="0", nullable=False))
    op.add_column("expense", sa.Column("notes", sa.String(), nullable=True))
    op.add_column("expense", sa.Column("currency", sa.String(length=3), server_default="USD", nullable=False))
    op.add_column("expense", sa.Column("receipt_key", sa.String(), nullable=True))
    op.create_index("ix_expense_created_at", "expense", ["created_at"])
    op.create_index("ix_expense_group_id", "expense", ["group_id"])
    op.create_table(
        "friendships",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("requester_id", sa.Integer(), nullable=False),
        sa.Column("addressee_id", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(), server_default="pending", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.Column("responded_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("requester_id <> addressee_id", name="ck_friendship_not_self"),
        sa.ForeignKeyConstraint(["requester_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["addressee_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("requester_id", "addressee_id", name="uq_friendship_direction"),
    )
    op.create_index("ix_friendships_participants", "friendships", ["requester_id", "addressee_id"])


def downgrade() -> None:
    op.drop_index("ix_friendships_participants", table_name="friendships")
    op.drop_table("friendships")
    op.drop_index("ix_expense_group_id", table_name="expense")
    op.drop_index("ix_expense_created_at", table_name="expense")
    op.drop_column("expense", "receipt_key")
    op.drop_column("expense", "currency")
    op.drop_column("expense", "notes")
    op.drop_column("users", "auth_version")
    op.drop_column("users", "locked_until")
    op.drop_column("users", "failed_login_attempts")
