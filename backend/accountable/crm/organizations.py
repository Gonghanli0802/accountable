"""Organizations: list, get one, add and edit."""

from typing import Any

from sqlalchemy import Connection, func, select
from sqlalchemy import update as sql_update

from accountable import clock
from accountable.crm.records import fetch, insert_row, merged, named, with_who
from accountable.crm.schemas import OrganizationIn
from accountable.crm.stages import OPEN_STAGES
from accountable.crm.tables import contacts, deals, organizations
from accountable.errors import NotFound, validate

FIELDS = ("name", "website", "industry", "notes")


def list_all(conn: Connection) -> list[dict[str, Any]]:
    """Every organization, with its contacts, open deals and open pipeline counted."""
    contact_counts = (
        select(contacts.c.organization_id, func.count().label("n"))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    open_deals = (
        select(
            deals.c.organization_id,
            func.count().label("n"),
            func.sum(deals.c.value).label("value"),
        )
        .where(deals.c.stage.in_(OPEN_STAGES))
        .group_by(deals.c.organization_id)
        .subquery()
    )
    query = (
        select(
            organizations,
            func.coalesce(contact_counts.c.n, 0).label("contact_count"),
            func.coalesce(open_deals.c.n, 0).label("open_deal_count"),
            func.coalesce(open_deals.c.value, 0).label("open_pipeline"),
        )
        .outerjoin(contact_counts, contact_counts.c.organization_id == organizations.c.id)
        .outerjoin(open_deals, open_deals.c.organization_id == organizations.c.id)
        .order_by(func.lower(organizations.c.name), organizations.c.id)
    )
    return [dict(row._mapping) for row in conn.execute(query)]


def get(conn: Connection, organization_id: int) -> dict[str, Any]:
    """One organization with its contacts and its deals, and who added and last changed it."""
    row = conn.execute(
        with_who(select(organizations), organizations).where(organizations.c.id == organization_id)
    ).first()
    if row is None:
        raise NotFound("Organization not found")
    organization = named(row)
    organization["contacts"] = [
        dict(row._mapping)
        for row in conn.execute(
            select(
                contacts.c.id,
                contacts.c.name,
                contacts.c.job_title,
                contacts.c.status,
                contacts.c.email,
            )
            .where(contacts.c.organization_id == organization_id)
            .order_by(func.lower(contacts.c.name), contacts.c.id)
        )
    ]
    organization["deals"] = [
        dict(row._mapping)
        for row in conn.execute(
            select(
                deals.c.id,
                deals.c.name,
                deals.c.stage,
                deals.c.value,
                deals.c.probability,
                deals.c.close_date,
            )
            .where(deals.c.organization_id == organization_id)
            .order_by(deals.c.close_date, deals.c.id)
        )
    ]
    return organization


def create(conn: Connection, data: dict[str, Any], *, by: str) -> dict[str, Any]:
    values = validate(OrganizationIn, data).model_dump()
    now = clock.now()
    new_id = insert_row(
        conn, organizations, **values, created_at=now, updated_at=now, created_by=by
    )
    return get(conn, new_id)


def update(
    conn: Connection, organization_id: int, changes: dict[str, Any], *, by: str
) -> dict[str, Any]:
    current = fetch(conn, organizations, organization_id, what="Organization")
    values = validate(OrganizationIn, merged(current, changes, FIELDS)).model_dump()
    conn.execute(
        sql_update(organizations)
        .where(organizations.c.id == organization_id)
        .values(**values, updated_at=clock.now(), updated_by=by)
    )
    return get(conn, organization_id)
