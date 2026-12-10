"""Bring a database up to the latest migration, and tell whether Accountable has used it before.

This is how the tables get created, now and after every later change to them.
"""

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect

from accountable.config import database_url
from accountable.db import get_engine, metadata

MIGRATIONS_DIR = Path(__file__).resolve().parent / "migrations"


def alembic_config(url: str | None = None) -> Config:
    """Alembic's settings, made in code rather than read from an alembic.ini."""
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS_DIR))
    # configparser treats % as the start of an interpolation, so escape it.
    config.set_main_option("sqlalchemy.url", (url or database_url()).replace("%", "%%"))
    return config


def upgrade(url: str | None = None) -> None:
    """Upgrade a database, the local file unless another URL is given."""
    url = url or database_url()
    if url.startswith("sqlite:///"):
        Path(url.removeprefix("sqlite:///")).parent.mkdir(parents=True, exist_ok=True)
    command.upgrade(alembic_config(url), "head")


def has_accountable_tables(url: str) -> bool:
    """Whether Accountable has started against this database before (Supabase mode's test for a new one).

    The local rule is simpler: the file doesn't exist yet.
    """
    ours = set(metadata.tables) | {"alembic_version"}
    return bool(ours & set(inspect(get_engine(url)).get_table_names()))
