"""Alembic's environment, configured in code by upgrade.py: a connection already in a
transaction, or a URL."""

from alembic import context
from sqlalchemy import Connection

import accountable.cli  # noqa: F401  (wires in every area, which puts their tables on the metadata, for autogenerate)
from accountable.db import metadata, schema_transaction


def database_url() -> str:
    url = context.config.get_main_option("sqlalchemy.url")
    if url is None:
        raise RuntimeError("Run the migrations through accountable.upgrade, which sets the URL")
    return url


def run_offline(url: str) -> None:
    context.configure(url=url, target_metadata=metadata, literal_binds=True, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


def run_in(connection: Connection) -> None:
    # In the caller's transaction, Alembic neither begins nor commits one of its own.
    context.configure(connection=connection, target_metadata=metadata, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


if context.is_offline_mode():
    run_offline(database_url())
elif (given := context.config.attributes.get("connection")) is not None:
    run_in(given)
else:
    with schema_transaction(database_url()) as connection:
        run_in(connection)
