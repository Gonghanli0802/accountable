"""The migrations and the tables in code never drift apart, keep the data already there, and
render as Postgres SQL."""

import io
from datetime import date, datetime

from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Integer,
    MetaData,
    String,
    Table,
    inspect,
    select,
)

from accountable import db
from accountable.db import metadata
from accountable.upgrade import alembic_config, upgrade

RECORD_TABLES = ("organizations", "contacts", "deals", "activities")


def test_upgrading_an_empty_database_creates_exactly_the_tables_in_the_metadata(engine):
    with engine.connect() as connection:
        context = MigrationContext.configure(connection, opts={"compare_type": True})
        assert compare_metadata(context, metadata) == []
        inspector = inspect(connection)
        assert set(inspector.get_table_names()) == set(metadata.tables) | {"alembic_version"}
        assert "people" in metadata.tables
        indexes = {i["name"] for t in metadata.tables for i in inspector.get_indexes(t)}
        who = {
            f"ix_{table}_{column}"
            for table in RECORD_TABLES
            for column in ("created_by", "updated_by")
        }
        assert len(who) == 8
        assert indexes == {
            "ix_contacts_organization_id",
            "ix_deals_organization_id",
            "ix_deals_contact_id",
            "ix_deals_stage_position",
            "ix_activities_contact_id",
            "ix_activities_deal_id",
            *who,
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


def _first_tables() -> dict[str, Table]:
    """The four tables as migration 0001 made them, before who added what."""
    old = MetaData()

    def table(name, *columns):
        stamps = (Column("created_at", DateTime), Column("updated_at", DateTime))
        return Table(name, old, Column("id", Integer, primary_key=True), *columns, *stamps)

    return {
        "organizations": table("organizations", Column("name", String)),
        "contacts": table(
            "contacts",
            Column("organization_id", Integer),
            Column("name", String),
            Column("email", String),
            Column("status", String),
        ),
        "deals": table(
            "deals",
            Column("organization_id", Integer),
            Column("contact_id", Integer),
            Column("name", String),
            Column("stage", String),
            Column("value", Integer),
            Column("probability", Integer),
            Column("close_date", Date),
            Column("position", Integer),
        ),
        "activities": table(
            "activities",
            Column("contact_id", Integer),
            Column("deal_id", Integer),
            Column("type", String),
            Column("description", String),
            Column("occurred_at", DateTime),
            Column("done", Boolean),
        ),
    }


def test_a_database_with_rows_in_every_table_upgrades_from_0001_keeping_every_row_and_link(db_path):
    url = f"sqlite:///{db_path}"
    command.upgrade(alembic_config(url), "0001")
    old = _first_tables()
    stamp = {"created_at": datetime(2026, 1, 2, 3, 4), "updated_at": datetime(2026, 1, 2, 3, 4)}
    with db.transaction(url) as conn:
        conn.execute(old["organizations"].insert().values(id=1, name="Lakeside", **stamp))
        conn.execute(
            old["contacts"]
            .insert()
            .values(
                id=2, organization_id=1, name="Ana", email="ana@example.org", status="lead", **stamp
            )
        )
        conn.execute(
            old["deals"]
            .insert()
            .values(
                id=3,
                organization_id=1,
                contact_id=2,
                name="Pilot",
                stage="demo",
                value=1000,
                probability=20,
                close_date=date(2026, 9, 1),
                position=0,
                **stamp,
            )
        )
        conn.execute(
            old["activities"]
            .insert()
            .values(
                id=4,
                contact_id=2,
                deal_id=3,
                type="note",
                description="Hi",
                occurred_at=stamp["created_at"],
                done=False,
                **stamp,
            )
        )
    db.dispose_engine(url)

    upgrade(url)

    tables = metadata.tables
    with db.transaction(url) as conn:
        assert conn.execute(select(tables["contacts"].c.organization_id)).scalar_one() == 1
        deal = conn.execute(select(tables["deals"])).one()._mapping
        assert (deal["organization_id"], deal["contact_id"], deal["name"]) == (1, 2, "Pilot")
        activity = conn.execute(select(tables["activities"])).one()._mapping
        assert (activity["contact_id"], activity["deal_id"], activity["description"]) == (
            2,
            3,
            "Hi",
        )
        for name in RECORD_TABLES:
            row = conn.execute(select(tables[name])).one()._mapping
            assert (row["created_by"], row["updated_by"]) == (None, None)
            assert row["created_at"] == stamp["created_at"]


def _postgres_sql() -> str:
    """Every migration, rendered as the SQL it would run on Postgres, with no database."""
    config = alembic_config("postgresql+psycopg://accountable@db.invalid/accountable")
    config.output_buffer = io.StringIO()
    command.upgrade(config, "head", sql=True)
    return config.output_buffer.getvalue()


def test_every_migration_renders_as_postgres_sql_with_no_database():
    sql = _postgres_sql()
    assert "CREATE TABLE organizations" in sql
    assert "CREATE TABLE people" in sql
    assert "ALTER TABLE deals ADD COLUMN created_by VARCHAR(36)" in sql
    assert (
        "ADD CONSTRAINT fk_activities_updated_by FOREIGN KEY(updated_by) REFERENCES people (id)"
        in sql
    )
    assert "CREATE INDEX ix_contacts_created_by ON contacts (created_by)" in sql
    assert "_alembic_tmp" not in sql  # Postgres changes tables in place, without copying them.
    # A display name of any length, which Postgres would refuse in VARCHAR(200).
    assert "ALTER TABLE people ALTER COLUMN display_name TYPE TEXT" in sql


def test_every_table_on_postgres_has_row_level_security_so_supabases_data_api_reaches_none():
    sql = _postgres_sql()
    for table in [*metadata.tables, "alembic_version"]:
        assert f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY" in sql
