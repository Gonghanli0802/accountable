"""The shared metadata, the engines and transactions."""

import threading
from collections.abc import Generator
from contextlib import contextmanager

from sqlalchemy import Connection, Engine, MetaData, create_engine, event, func, select

from accountable.config import database_url as local_database_url

metadata = MetaData()

_engines: dict[str, Engine] = {}

# The database the running app uses, set when it starts. None means the local file.
_app_database_url: str | None = None


def use_database(url: str | None) -> None:
    """Point transaction() and get_engine() at the app's database (None: the local file)."""
    global _app_database_url
    _app_database_url = url


def current_url() -> str:
    return _app_database_url or local_database_url()


def _turn_on_sqlite_foreign_keys(dbapi_connection, _record) -> None:
    # SQLite ignores foreign keys unless each connection turns them on, and
    # SQLAlchemy Core has no construct for this. It is the project's only SQL string.
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


def _make_engine(url: str) -> Engine:
    if url.startswith("sqlite"):
        engine = create_engine(url, connect_args={"timeout": 15})
        event.listen(engine, "connect", _turn_on_sqlite_foreign_keys)
        return engine
    # Supabase's pooler drops idle connections, so each one is checked before use, and its free
    # plan allows few connections, shared by Render and `npm start`, so the pool stays small.
    return create_engine(url, pool_pre_ping=True, pool_size=3, max_overflow=2, pool_recycle=300)


def get_engine(url: str | None = None) -> Engine:
    """One engine per database URL, made the first time it's asked for."""
    url = url or current_url()
    engine = _engines.get(url)
    if engine is None:
        engine = _engines[url] = _make_engine(url)
    return engine


def dispose_engine(url: str | None = None) -> None:
    engine = _engines.pop(url or current_url(), None)
    if engine is not None:
        engine.dispose()


# Changes that read before they write (two moves at once) must not interleave, or each could work
# from the same old rows. SQLite doesn't lock until its first write, so a lock around each
# transaction makes them run one at a time; the app is one process there. Postgres may serve
# Render and `npm start` at once, so there each transaction first takes a lock the database holds
# until it ends.
_sqlite_lock = threading.RLock()
_POSTGRES_LOCK_KEY = 2026_12_10


@contextmanager
def transaction(url: str | None = None) -> Generator[Connection]:
    """A connection inside a transaction: committed on success, rolled back on error."""
    engine = get_engine(url)
    if engine.dialect.name == "sqlite":
        with _sqlite_lock, engine.begin() as conn:
            yield conn
        return
    with engine.begin() as conn:
        conn.execute(select(func.pg_advisory_xact_lock(_POSTGRES_LOCK_KEY)))
        yield conn
