"""Contacts: list, get one, add and edit."""

from typing import Any

from sqlalchemy import Connection, func, select
from sqlalchemy import update as sql_update

from accountable import clock
from accountable.crm.records import exists, fetch, insert_row, merged, named, with_who
from accountable.crm.schemas import ContactIn
from accountable.crm.tables import contacts, deals, organizations
from accountable.errors import FieldErrors, NotFound, validate

FIELDS = ("name", "email", "phone", "job_title", "organization_id", "status")


def list_all(conn: Connection) -> list[dict[str, Any]]:
    """Every contact, with their organization's name."""
    query = (
        select(contacts, organizations.c.name.label("organization_name"))
        .outerjoin(organizations, organizations.c.id == contacts.c.organization_id)
        .order_by(func.lower(contacts.c.name), contacts.c.id)
    )
    return [dict(row._mapping) for row in conn.execute(query)]


def get(conn: Connection, contact_id: int) -> dict[str, Any]:
    """One contact with their organization and the deals where they're the main contact, and who
    added and last changed them."""
    query = select(contacts, organizations.c.name.label("organization_name")).outerjoin(
        organizations, organizations.c.id == contacts.c.organization_id
    )
    row = conn.execute(with_who(query, contacts).where(contacts.c.id == contact_id)).first()
    if row is None:
        raise NotFound("Contact not found")
    contact = named(row)
    contact["deals"] = [
        dict(r._mapping)
        for r in conn.execute(
            select(
                deals.c.id,
                deals.c.name,
                deals.c.stage,
                deals.c.value,
                deals.c.probability,
                deals.c.close_date,
                deals.c.organization_id,
                organizations.c.name.label("organization_name"),
            )
            .outerjoin(organizations, organizations.c.id == deals.c.organization_id)
            .where(deals.c.contact_id == contact_id)
            .order_by(deals.c.close_date, deals.c.id)
        )
    ]
    return contact


def _check_links(conn: Connection, values: dict[str, Any]) -> None:
    if not exists(conn, organizations, values["organization_id"]):
        raise FieldErrors({"organization_id": "Choose an organization"})


def create(conn: Connection, data: dict[str, Any], *, by: str) -> dict[str, Any]:
    values = validate(ContactIn, data).model_dump()
    _check_links(conn, values)
    now = clock.now()
    new_id = insert_row(conn, contacts, **values, created_at=now, updated_at=now, created_by=by)
    return get(conn, new_id)


def update(
    conn: Connection, contact_id: int, changes: dict[str, Any], *, by: str
) -> dict[str, Any]:
    current = fetch(conn, contacts, contact_id, what="Contact")
    values = validate(ContactIn, merged(current, changes, FIELDS)).model_dump()
    _check_links(conn, values)
    conn.execute(
        sql_update(contacts)
        .where(contacts.c.id == contact_id)
        .values(**values, updated_at=clock.now(), updated_by=by)
    )
    return get(conn, contact_id)


def make_customer(conn: Connection, contact_id: int, *, by: str) -> None:
    """Won makes the main contact a customer, so whoever moved the deal becomes their last changer."""
    conn.execute(
        sql_update(contacts)
        .where(contacts.c.id == contact_id)
        .where(contacts.c.status != "customer")
        .values(status="customer", updated_at=clock.now(), updated_by=by)
    )
