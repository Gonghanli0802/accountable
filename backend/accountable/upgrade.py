"""Bring a database up to the latest migration, and tell whether Accountable has used it before.

This is how the tables get created, now and after every later change to them.
"""

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import Connection, inspect

from accountable.config import database_url
from accountable.db import metadata, schema_transaction

MIGRATIONS_DIR = Path(__file__).resolve().parent / "migrations"


def alembic_config(url: str | None = None, connection: Connection | None = None) -> Config:
    """Alembic's settings, made in code rather than read from an alembic.ini. The database is a
    connection already in a transaction, or else a URL (the local file unless one is given)."""
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS_DIR))
    if connection is not None:
        config.attributes["connection"] = connection
    else:
        # configparser treats % as the start of an interpolation, so escape it.
        config.set_main_option("sqlalchemy.url", (url or database_url()).replace("%", "%%"))
    return config


def upgrade(url: str | None = None) -> None:
    """Upgrade a database, the local file unless another URL is given, in a transaction of its own."""
    with schema_transaction(url or database_url()) as connection:
        upgrade_in(connection)


def upgrade_in(connection: Connection) -> None:
    """Upgrade the database inside the caller's transaction, so what else it does is kept with
    the upgrade, or neither is."""
    command.upgrade(alembic_config(connection=connection), "head")


def has_accountable_tables(connection: Connection) -> bool:
    """Whether Accountable has started against this database before (decision 9)."""
    ours = set(metadata.tables) | {"alembic_version"}
    return bool(ours & set(inspect(connection).get_table_names()))
