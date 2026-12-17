"""Prevent reverse friendship and duplicate pending invitation rows."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d51b7c9e4a20"
down_revision: Union[str, Sequence[str], None] = "c42a8d7e9f10"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Keep the earliest row when a pre-existing database contains duplicates.
    op.execute(sa.text("""
        DELETE FROM invites a
        USING invites b
        WHERE a.id > b.id
          AND a.group_id = b.group_id
          AND lower(a.invited_email) = lower(b.invited_email)
          AND a.status = 'pending' AND b.status = 'pending'
    """))
    op.execute(sa.text("""
        DELETE FROM friendships a
        USING friendships b
        WHERE a.id > b.id
          AND least(a.requester_id, a.addressee_id) = least(b.requester_id, b.addressee_id)
          AND greatest(a.requester_id, a.addressee_id) = greatest(b.requester_id, b.addressee_id)
    """))
    op.create_index(
        "uq_pending_invite_recipient", "invites", ["group_id", "invited_email"],
        unique=True, postgresql_where=sa.text("status = 'pending'"),
    )
    op.create_index(
        "uq_friendship_pair", "friendships",
        [sa.text("least(requester_id, addressee_id)"), sa.text("greatest(requester_id, addressee_id)")],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index("uq_friendship_pair", table_name="friendships")
    op.drop_index("uq_pending_invite_recipient", table_name="invites")
