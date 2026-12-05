"""Small helpers the CRM's record modules share."""

from typing import Any

from sqlalchemy import Connection, Row, Table, insert, select

from accountable.errors import NotFound


def as_dict(row: Row | None) -> dict[str, Any] | None:
    return None if row is None else dict(row._mapping)


def fetch(conn: Connection, table: Table, record_id: int, *, what: str) -> dict[str, Any]:
    """One stored row, or NotFound."""
    row = conn.execute(select(table).where(table.c.id == record_id)).first()
    if row is None:
        raise NotFound(f"{what} not found")
    return dict(row._mapping)


def insert_row(conn: Connection, table: Table, **values: Any) -> int:
    """Add one row and return its new id."""
    return conn.execute(insert(table).values(**values).returning(table.c.id)).scalar_one()


def exists(conn: Connection, table: Table, record_id: int | None) -> bool:
    if record_id is None:
        return False
    return conn.execute(select(table.c.id).where(table.c.id == record_id)).first() is not None


def merged(
    current: dict[str, Any], changes: dict[str, Any], fields: tuple[str, ...]
) -> dict[str, Any]:
    """The record as it will be saved: the stored fields with the changes laid over them."""
    if not isinstance(changes, dict):
        changes = {}
    return {field: changes[field] if field in changes else current.get(field) for field in fields}
