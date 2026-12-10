"""Activities: timelines, logging and editing."""

from typing import Any

from sqlalchemy import Connection, select
from sqlalchemy import update as sql_update

from accountable import clock
from accountable.crm.records import fetch, insert_row, merged, named, with_who
from accountable.crm.schemas import STAGE_CHANGE, ActivityEdit, ActivityIn
from accountable.crm.tables import activities, contacts, deals
from accountable.errors import FieldErrors, NotFound, RuleBroken, validate

EDIT_FIELDS = ("type", "description", "occurred_at", "follow_up_date", "done")


def query():
    """Activities with their contact's and deal's names, and who added and last changed each."""
    with_names = (
        select(activities, contacts.c.name.label("contact_name"), deals.c.name.label("deal_name"))
        .outerjoin(contacts, contacts.c.id == activities.c.contact_id)
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
    )
    return with_who(with_names, activities)


NEWEST_FIRST = (
    activities.c.occurred_at.desc(),
    activities.c.created_at.desc(),
    activities.c.id.desc(),
)


def timeline(
    conn: Connection, *, contact_id: int | None = None, deal_id: int | None = None
) -> list[dict[str, Any]]:
    """Newest first. A contact's timeline includes the activities logged on their deals, which are linked to them."""
    selected = query()
    if contact_id is not None:
        selected = selected.where(activities.c.contact_id == contact_id)
    if deal_id is not None:
        selected = selected.where(activities.c.deal_id == deal_id)
    return [named(row) for row in conn.execute(selected.order_by(*NEWEST_FIRST))]


def get(conn: Connection, activity_id: int) -> dict[str, Any]:
    row = conn.execute(query().where(activities.c.id == activity_id)).first()
    if row is None:
        raise NotFound("Activity not found")
    return named(row)


def create(conn: Connection, data: dict[str, Any], *, by: str) -> dict[str, Any]:
    """Log an activity. One on a deal is also linked to the deal's main contact at this moment."""
    values = validate(ActivityIn, data).model_dump()
    if values["deal_id"] is not None:
        deal = conn.execute(
            select(deals.c.contact_id).where(deals.c.id == values["deal_id"])
        ).first()
        if deal is None:
            raise FieldErrors({"deal_id": "Choose a deal"})
        values["contact_id"] = deal.contact_id
    elif values["contact_id"] is not None:
        if (
            conn.execute(select(contacts.c.id).where(contacts.c.id == values["contact_id"])).first()
            is None
        ):
            raise FieldErrors({"contact_id": "Choose a contact"})
    else:
        raise FieldErrors({"contact_id": "Choose a contact or a deal"})
    now = clock.now()
    activity_id = insert_row(
        conn,
        activities,
        **values,
        from_stage=None,
        to_stage=None,
        created_at=now,
        updated_at=now,
        created_by=by,
    )
    return get(conn, activity_id)


def update(
    conn: Connection, activity_id: int, changes: dict[str, Any], *, by: str
) -> dict[str, Any]:
    """Edit the type, description, date and time, follow-up date, or done. Never the contact or deal.

    A stage change keeps its type, and editing it never changes the deal's stage.
    """
    changes = changes if isinstance(changes, dict) else {}
    current = fetch(conn, activities, activity_id, what="Activity")
    for link in ("contact_id", "deal_id"):
        if link in changes and changes[link] != current[link]:
            raise RuleBroken("An activity can't be moved to another contact or deal")
    is_stage_change = current["type"] == STAGE_CHANGE
    if "type" in changes and changes["type"] != current["type"]:
        if is_stage_change:
            raise RuleBroken("A stage change's type can't be changed")
        if changes["type"] == STAGE_CHANGE:
            raise FieldErrors({"type": "Choose a type"})
    values = validate(ActivityEdit, merged(current, changes, EDIT_FIELDS)).model_dump()
    conn.execute(
        sql_update(activities)
        .where(activities.c.id == activity_id)
        .values(**values, updated_at=clock.now(), updated_by=by)
    )
    return get(conn, activity_id)
