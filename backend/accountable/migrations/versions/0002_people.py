"""People, and who added and last changed each record.

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-10
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

RECORD_TABLES = ("organizations", "contacts", "deals", "activities")
WHO = ("created_by", "updated_by")


def upgrade() -> None:
    op.create_table(
        "people",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("email", sa.String(320), nullable=False),
        sa.Column("display_name", sa.String(200)),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    # Batch mode copies each table on SQLite, which can't add a foreign key to one in place,
    # and is a plain ALTER TABLE on Postgres.
    for table in RECORD_TABLES:
        with op.batch_alter_table(table) as batch:
            for column in WHO:
                batch.add_column(sa.Column(column, sa.String(36)))
                batch.create_foreign_key(f"fk_{table}_{column}", "people", [column], ["id"])
                batch.create_index(f"ix_{table}_{column}", [column])


def downgrade() -> None:
    for table in RECORD_TABLES:
        with op.batch_alter_table(table) as batch:
            for column in WHO:
                batch.drop_index(f"ix_{table}_{column}")
                batch.drop_constraint(f"fk_{table}_{column}", type_="foreignkey")
                batch.drop_column(column)
    op.drop_table("people")
