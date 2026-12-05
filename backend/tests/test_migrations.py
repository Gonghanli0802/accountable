"""The migrations and crm/tables.py never drift apart."""

from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import inspect

from accountable import db
from accountable.db import metadata
from accountable.upgrade import upgrade


def test_upgrading_an_empty_database_creates_exactly_the_tables_in_the_metadata(engine):
    with engine.connect() as connection:
        context = MigrationContext.configure(connection, opts={"compare_type": True})
        assert compare_metadata(context, metadata) == []
        inspector = inspect(connection)
        assert set(inspector.get_table_names()) == set(metadata.tables) | {"alembic_version"}
        indexes = {i["name"] for t in metadata.tables for i in inspector.get_indexes(t)}
        assert indexes == {
            "ix_contacts_organization_id",
            "ix_deals_organization_id",
            "ix_deals_contact_id",
            "ix_deals_stage_position",
            "ix_activities_contact_id",
            "ix_activities_deal_id",
        }


def test_upgrading_twice_changes_nothing(engine):
    def snapshot():
        with engine.connect() as connection:
            inspector = inspect(connection)
            return {
                t: (
                    [(c["name"], str(c["type"]), c["nullable"]) for c in inspector.get_columns(t)],
                    inspector.get_indexes(t),
                    inspector.get_foreign_keys(t),
                )
                for t in inspector.get_table_names()
            }

    before = snapshot()
    upgrade()
    db.dispose_engine()
    assert snapshot() == before
