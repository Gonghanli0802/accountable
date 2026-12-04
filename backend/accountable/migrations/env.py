"""Alembic's environment, configured in code from the URL that upgrade.py passes in."""

from alembic import context

import accountable.cli  # noqa: F401  (wires in every area, which puts their tables on the metadata, for autogenerate)
from accountable.db import get_engine, metadata

url = context.config.get_main_option("sqlalchemy.url")


def run_offline() -> None:
    context.configure(url=url, target_metadata=metadata, literal_binds=True, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


def run_online() -> None:
    with get_engine(url).connect() as connection:
        context.configure(connection=connection, target_metadata=metadata, render_as_batch=True)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_offline()
else:
    run_online()
