"""Small helpers the CRM's record modules share."""

from typing import Any

from sqlalchemy import Connection, Row, Select, Table, insert, select

from accountable.auth.people import people, shown_name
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


def with_who(query: Select, table: Table) -> Select:
    """The query, with who added each row and who last changed it, for `named` to turn into names."""
    adder, changer = people.alias("adder"), people.alias("changer")
    return (
        query.add_columns(
            adder.c.display_name.label("adder_display_name"),
            adder.c.email.label("adder_email"),
            changer.c.display_name.label("changer_display_name"),
            changer.c.email.label("changer_email"),
        )
        .outerjoin(adder, adder.c.id == table.c.created_by)
        .outerjoin(changer, changer.c.id == table.c.updated_by)
    )


def _shown(display_name: str | None, email: str | None) -> str | None:
    return None if email is None else shown_name(display_name, email)


def named(row: Row) -> dict[str, Any]:
    """A row from a `with_who` query, with `added_by` and `changed_by` as shown names, or None."""
    record = dict(row._mapping)
    record["added_by"] = _shown(record.pop("adder_display_name"), record.pop("adder_email"))
    record["changed_by"] = _shown(record.pop("changer_display_name"), record.pop("changer_email"))
    return record
