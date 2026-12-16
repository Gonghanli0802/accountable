"""Deleting, with the rules from the spec's table, written in code rather than database cascades.

| Deleting        | Also deletes                                   | Keeps, unlinked                                          |
| An organization | Its deals, and every activity on those deals   | Its contacts, with no organization (and their activities) |
| A contact       | Activities logged on the contact with no deal  | Deals where they're the main contact, with no main contact |
| A deal          | Every activity on the deal, stage changes too  |                                                          |
| An activity     |                                                |                                                          |
"""

from typing import Any, Literal

from sqlalchemy import Connection, func, select
from sqlalchemy import delete as sql_delete
from sqlalchemy import update as sql_update

from accountable import clock
from accountable.crm import deals as deal_records
from accountable.crm.records import fetch
from accountable.crm.schemas import STAGE_CHANGE
from accountable.crm.tables import activities, contacts, deals, organizations
from accountable.errors import NotFound, RuleBroken

Kind = Literal["organization", "contact", "deal", "activity"]


def _count(conn: Connection, query) -> int:
    return conn.scalar(select(func.count()).select_from(query.subquery())) or 0


def _counts(conn: Connection, kind: Kind, record_id: int) -> dict[str, Any]:
    """What deleting this record would do: its name, and the linked records deleted and kept."""
    deletes = {"deals": 0, "activities": 0}
    keeps = {"contacts": 0, "deals": 0}
    if kind == "organization":
        record = fetch(conn, organizations, record_id, what="Organization")
        deal_ids = select(deals.c.id).where(deals.c.organization_id == record_id)
        deletes["deals"] = _count(conn, deal_ids)
        deletes["activities"] = _count(
            conn, select(activities.c.id).where(activities.c.deal_id.in_(deal_ids))
        )
        keeps["contacts"] = _count(
            conn, select(contacts.c.id).where(contacts.c.organization_id == record_id)
        )
    elif kind == "contact":
        record = fetch(conn, contacts, record_id, what="Contact")
        deletes["activities"] = _count(
            conn,
            select(activities.c.id).where(
                activities.c.contact_id == record_id, activities.c.deal_id.is_(None)
            ),
        )
        keeps["deals"] = _count(conn, select(deals.c.id).where(deals.c.contact_id == record_id))
    elif kind == "deal":
        record = fetch(conn, deals, record_id, what="Deal")
        deletes["activities"] = _count(
            conn, select(activities.c.id).where(activities.c.deal_id == record_id)
        )
    elif kind == "activity":
        record = fetch(conn, activities, record_id, what="Activity")
        record = {**record, "name": record["description"]}
    else:
        raise NotFound()
    return {
        "kind": kind,
        "id": record_id,
        "name": record["name"],
        "deletes": deletes,
        "keeps": keeps,
    }


def preview(conn: Connection, kind: Kind, record_id: int) -> dict[str, Any]:
    """The counts for the delete dialog."""
    return _counts(conn, kind, record_id)


def delete(conn: Connection, kind: Kind, record_id: int, *, by: str) -> dict[str, Any]:
    """Delete a record and apply its rule, in the caller's transaction. Returns what was done.

    The records a delete leaves unlinked were changed by it, so `by` becomes their last changer.
    """
    done = _counts(conn, kind, record_id)
    now = clock.now()
    if kind == "organization":
        org_deals = select(deals.c.id).where(deals.c.organization_id == record_id)
        stages_touched = set(
            conn.scalars(select(deals.c.stage).where(deals.c.organization_id == record_id))
        )
        conn.execute(sql_delete(activities).where(activities.c.deal_id.in_(org_deals)))
        conn.execute(sql_delete(deals).where(deals.c.organization_id == record_id))
        conn.execute(
            sql_update(contacts)
            .where(contacts.c.organization_id == record_id)
            .values(organization_id=None, updated_at=now, updated_by=by)
        )
        conn.execute(sql_delete(organizations).where(organizations.c.id == record_id))
        for stage in stages_touched:
            deal_records.renumber_column(conn, stage)
    elif kind == "contact":
        conn.execute(
            sql_delete(activities).where(
                activities.c.contact_id == record_id, activities.c.deal_id.is_(None)
            )
        )
        conn.execute(
            sql_update(activities)
            .where(activities.c.contact_id == record_id)
            .values(contact_id=None, updated_at=now, updated_by=by)
        )
        conn.execute(
            sql_update(deals)
            .where(deals.c.contact_id == record_id)
            .values(contact_id=None, updated_at=now, updated_by=by)
        )
        conn.execute(sql_delete(contacts).where(contacts.c.id == record_id))
    elif kind == "deal":
        stage = conn.execute(select(deals.c.stage).where(deals.c.id == record_id)).scalar_one()
        conn.execute(sql_delete(activities).where(activities.c.deal_id == record_id))
        conn.execute(sql_delete(deals).where(deals.c.id == record_id))
        deal_records.renumber_column(conn, stage)
    elif kind == "activity":
        activity_type = conn.scalar(select(activities.c.type).where(activities.c.id == record_id))
        if activity_type == STAGE_CHANGE:
            raise RuleBroken("Stage changes can't be deleted")
        conn.execute(sql_delete(activities).where(activities.c.id == record_id))
    return done
