"""The shared metadata, the engine and transactions."""

import threading
from collections.abc import Generator
from contextlib import contextmanager

from sqlalchemy import Connection, Engine, MetaData, create_engine, event

from accountable.config import database_url

metadata = MetaData()

_engines: dict[str, Engine] = {}


def _turn_on_sqlite_foreign_keys(dbapi_connection, _record) -> None:
    # SQLite ignores foreign keys unless each connection turns them on, and
    # SQLAlchemy Core has no construct for this. It is the project's only SQL string.
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


def get_engine(url: str | None = None) -> Engine:
    """One engine per database URL, made the first time it's asked for."""
    url = url or database_url()
    engine = _engines.get(url)
    if engine is None:
        is_sqlite = url.startswith("sqlite")
        engine = create_engine(url, connect_args={"timeout": 15} if is_sqlite else {})
        if is_sqlite:
            event.listen(engine, "connect", _turn_on_sqlite_foreign_keys)
        _engines[url] = engine
    return engine


def dispose_engine(url: str | None = None) -> None:
    engine = _engines.pop(url or database_url(), None)
    if engine is not None:
        engine.dispose()


# SQLite doesn't start a transaction until its first write, so the reads before it hold no lock,
# and two requests that read then write (two moves at once) could each work from the same old rows.
# The app is one process, so a lock around each transaction makes them run one at a time. It's
# only taken for SQLite: Postgres isolates transactions itself.
_sqlite_lock = threading.RLock()


@contextmanager
def transaction(url: str | None = None) -> Generator[Connection]:
    """A connection inside a transaction: committed on success, rolled back on error."""
    engine = get_engine(url)
    if engine.dialect.name != "sqlite":
        with engine.begin() as conn:
            yield conn
        return
    with _sqlite_lock, engine.begin() as conn:
        yield conn
