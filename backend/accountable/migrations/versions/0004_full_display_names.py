"""A person's display name kept in full, however long it is in Supabase.

It's saved from their token on every request, so a name longer than its column would refuse
every request they make on Postgres, `/api/me` included.

Revision ID: 0004
Revises: 0003
Create Date: 2026-12-15
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0004"
down_revision: str | None = "0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Batch mode copies the table on SQLite, and is a plain ALTER TABLE on Postgres.
    with op.batch_alter_table("people") as batch:
        batch.alter_column("display_name", type_=sa.Text(), existing_type=sa.String(200))


def downgrade() -> None:
    with op.batch_alter_table("people") as batch:
        batch.alter_column("display_name", type_=sa.String(200), existing_type=sa.Text())
