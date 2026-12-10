"""Alembic's environment, configured in code from the URL that upgrade.py passes in."""

from alembic import context
from sqlalchemy import create_engine
from sqlalchemy.pool import NullPool

import accountable.cli  # noqa: F401  (wires in every area, which puts their tables on the metadata, for autogenerate)
from accountable.db import metadata


def database_url() -> str:
    url = context.config.get_main_option("sqlalchemy.url")
    if url is None:
        raise RuntimeError("Run the migrations through accountable.upgrade, which sets the URL")
    return url


def run_offline(url: str) -> None:
    context.configure(url=url, target_metadata=metadata, literal_binds=True, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


def run_online(url: str) -> None:
    # An engine of its own, without the app's foreign keys listener: on SQLite, batch mode copies
    # a table and drops the old one, which SQLite refuses with foreign keys on while other rows
    # point at it. Postgres changes tables in place, so it doesn't mind.
    engine = create_engine(url, poolclass=NullPool)
    try:
        with engine.connect() as connection:
            context.configure(connection=connection, target_metadata=metadata, render_as_batch=True)
            with context.begin_transaction():
                context.run_migrations()
    finally:
        engine.dispose()


if context.is_offline_mode():
    run_offline(database_url())
else:
    run_online(database_url())
