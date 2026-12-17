"""Store the selected expense split strategy."""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "c42a8d7e9f10"
down_revision: Union[str, Sequence[str], None] = "b31f4e8a2d11"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("expense", sa.Column("split_type", sa.String(), server_default="equal", nullable=False))


def downgrade() -> None:
    op.drop_column("expense", "split_type")
