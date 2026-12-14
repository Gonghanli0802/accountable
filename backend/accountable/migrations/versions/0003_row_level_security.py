"""Row level security on every table, with no policies, so Supabase's Data API reaches none of them.

Anyone can call the Data API with the publishable key, which is in the page. The backend owns
the tables, and an owner isn't held back by row level security, so its own queries are unaffected.
SQLite has no such thing, and nothing but the backend reaches the local file.

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-14
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# alembic_version too: through the Data API, a stranger could otherwise change the version
# and make the next start run the migrations again.
TABLES = ("people", "organizations", "contacts", "deals", "activities", "alembic_version")


def _on_postgres() -> bool:
    return op.get_context().dialect.name == "postgresql"


def upgrade() -> None:
    if _on_postgres():
        for table in TABLES:
            op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    if _on_postgres():
        for table in TABLES:
            op.execute(f"ALTER TABLE {table} DISABLE ROW LEVEL SECURITY")
