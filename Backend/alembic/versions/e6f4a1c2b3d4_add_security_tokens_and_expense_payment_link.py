"""Add settlement expense links and one-time security token storage."""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "e6f4a1c2b3d4"
down_revision: Union[str, Sequence[str], None] = "d51b7c9e4a20"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("payments", sa.Column("expense_id", sa.Integer(), nullable=True))
    op.create_foreign_key("fk_payments_expense_id", "payments", "expense", ["expense_id"], ["id"], ondelete="SET NULL")
    for table, columns in {
        "password_reset_tokens": [
            sa.Column("id", sa.Integer(), primary_key=True), sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("token_hash", sa.String(), nullable=False), sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("used_at", sa.DateTime(timezone=True)), sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        ],
        "otp_challenges": [
            sa.Column("id", sa.Integer(), primary_key=True), sa.Column("email", sa.String(), nullable=False),
            sa.Column("code_hash", sa.String(), nullable=False), sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("used_at", sa.DateTime(timezone=True)), sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        ],
        "oauth_states": [
            sa.Column("id", sa.Integer(), primary_key=True), sa.Column("value", sa.String(), nullable=False),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False), sa.Column("used_at", sa.DateTime(timezone=True)),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        ],
    }.items():
        op.create_table(table, *columns)
    op.create_index("ix_password_reset_tokens_token_hash", "password_reset_tokens", ["token_hash"], unique=True)
    op.create_index("ix_otp_challenges_email", "otp_challenges", ["email"])
    op.create_index("ix_oauth_states_value", "oauth_states", ["value"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_oauth_states_value", table_name="oauth_states")
    op.drop_index("ix_otp_challenges_email", table_name="otp_challenges")
    op.drop_index("ix_password_reset_tokens_token_hash", table_name="password_reset_tokens")
    op.drop_table("oauth_states")
    op.drop_table("otp_challenges")
    op.drop_table("password_reset_tokens")
    op.drop_constraint("fk_payments_expense_id", "payments", type_="foreignkey")
    op.drop_column("payments", "expense_id")
