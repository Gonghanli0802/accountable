"""Deals: list, get one, add and edit, the stage rules, and moves on the pipeline."""

from typing import Any

from sqlalchemy import Connection, insert, select
from sqlalchemy import update as sql_update
from sqlalchemy.orm import aliased

from accountable import clock
from accountable.crm import contacts as contact_records
from accountable.crm import stages
from accountable.crm.records import exists, fetch, insert_row, merged, named, with_who
from accountable.crm.schemas import STAGE_CHANGE, DealIn, MoveIn
from accountable.crm.stages import LOST, WON
from accountable.crm.tables import activities, contacts, deals, organizations
from accountable.errors import FieldErrors, NotFound, validate

FIELDS = ("name", "organization_id", "contact_id", "stage", "value", "probability", "close_date")
CLOSED = (WON, LOST)
FURTHEST_OPEN_STAGE = stages.OPEN_STAGES[-1]


def _query():
    contact_org = aliased(organizations)
    query = (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
            contacts.c.organization_id.label("contact_organization_id"),
            contact_org.c.name.label("contact_organization_name"),
        )
        .outerjoin(organizations, organizations.c.id == deals.c.organization_id)
        .outerjoin(contacts, contacts.c.id == deals.c.contact_id)
        .outerjoin(contact_org, contact_org.c.id == contacts.c.organization_id)
    )
    return with_who(query, deals)


def list_all(conn: Connection) -> list[dict[str, Any]]:
    """Every deal, with its organization's and main contact's names."""
    query = _query().order_by(deals.c.close_date, deals.c.id)
    return [named(row) for row in conn.execute(query)]


def get(conn: Connection, deal_id: int) -> dict[str, Any]:
    """One deal, with its organization, its main contact, and the contact's own organization."""
    row = conn.execute(_query().where(deals.c.id == deal_id)).first()
    if row is None:
        raise NotFound("Deal not found")
    return named(row)


# ---------- positions ----------


def column_ids(conn: Connection, stage: str, *, leave_out: int | None = None) -> list[int]:
    """The ids of the deals in a column, in order."""
    query = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    return [deal_id for deal_id in conn.scalars(query) if deal_id != leave_out]


def renumber(conn: Connection, ids: list[int]) -> None:
    """Positions from 0, in the order given, with no gaps or repeats."""
    for position, deal_id in enumerate(ids):
        conn.execute(sql_update(deals).where(deals.c.id == deal_id).values(position=position))


def renumber_column(conn: Connection, stage: str) -> None:
    renumber(conn, column_ids(conn, stage))


def _put_at(conn: Connection, deal_id: int, stage: str, index: int) -> None:
    ids = column_ids(conn, stage, leave_out=deal_id)
    ids.insert(max(0, min(index, len(ids))), deal_id)
    renumber(conn, ids)


# ---------- the stage rules ----------


def change_stage(
    conn: Connection,
    deal_id: int,
    new_stage: str,
    *,
    by: str,
    probability: int | None = None,
    close_date: Any = None,
) -> None:
    """Apply the six stage rules, in one transaction with the caller. `by` moved the deal.

    A probability or close date given here (from the deal form) is used in place of the rules' value.
    Positions are left to the caller.
    """
    deal = fetch(conn, deals, deal_id, what="Deal")
    old_stage = deal["stage"]
    if new_stage == old_stage:
        return
    values: dict[str, Any] = {"stage": new_stage, "updated_at": clock.now(), "updated_by": by}

    # 1. The new stage's usual probability, replacing one set by hand.
    values["probability"] = (
        probability if probability is not None else stages.usual_probability(new_stage)
    )

    # 2. A stage-change entry on the deal, linked to its main contact if it has one.
    conn.execute(
        insert(activities).values(
            type=STAGE_CHANGE,
            description=f"Moved from {stages.stage_name(old_stage)} to {stages.stage_name(new_stage)}",
            occurred_at=clock.now(),
            contact_id=deal["contact_id"],
            deal_id=deal_id,
            follow_up_date=None,
            done=False,
            from_stage=old_stage,
            to_stage=new_stage,
            created_at=clock.now(),
            updated_at=clock.now(),
            created_by=by,
        )
    )

    # 3. Won or Lost: the close date becomes today. Reopening keeps it.
    if new_stage in CLOSED:
        values["close_date"] = close_date or clock.today()
    elif close_date is not None:
        values["close_date"] = close_date

    # 4. Won makes the main contact a customer.
    if new_stage == WON and deal["contact_id"] is not None:
        contact_records.make_customer(conn, deal["contact_id"], by=by)

    # 5. Lost records the stage it was lost at (the furthest open stage, if it was Won).
    # 6. Any move away from Lost clears it.
    if new_stage == LOST:
        values["lost_at_stage"] = FURTHEST_OPEN_STAGE if old_stage == WON else old_stage
    else:
        values["lost_at_stage"] = None

    conn.execute(sql_update(deals).where(deals.c.id == deal_id).values(**values))


def move(conn: Connection, deal_id: int, data: dict[str, Any], *, by: str) -> dict[str, Any]:
    """Move a deal to a place in a column. Another column follows the stage rules, with the rules' values.

    A change of place within a column on its own isn't a change: it leaves who changed it, and when, alone.
    """
    target = validate(MoveIn, data)
    deal = fetch(conn, deals, deal_id, what="Deal")
    if target.stage != deal["stage"]:
        renumber(conn, column_ids(conn, deal["stage"], leave_out=deal_id))
        change_stage(conn, deal_id, target.stage, by=by)
    _put_at(conn, deal_id, target.stage, target.index)
    return get(conn, deal_id)


# ---------- add and edit ----------


def _check_links(conn: Connection, values: dict[str, Any], *, check_match: bool) -> None:
    """The organization and main contact exist, and the contact belongs to the organization."""
    if not exists(conn, organizations, values["organization_id"]):
        raise FieldErrors({"organization_id": "Choose an organization"})
    contact_org = conn.execute(
        select(contacts.c.organization_id).where(contacts.c.id == values["contact_id"])
    ).first()
    if contact_org is None:
        raise FieldErrors({"contact_id": "Choose a main contact"})
    if check_match and contact_org[0] != values["organization_id"]:
        raise FieldErrors({"contact_id": "Choose a contact from this organization"})


def create(conn: Connection, data: dict[str, Any], *, by: str) -> dict[str, Any]:
    """Add a deal at the top of its column. Won or Lost follow rules 3 and 4; nothing is logged."""
    data = dict(data) if isinstance(data, dict) else {}
    if data.get("stage") in CLOSED and not data.get("close_date"):
        data["close_date"] = clock.today()
    values = validate(DealIn, data).model_dump()
    _check_links(conn, values, check_match=True)
    if values["probability"] is None:
        values["probability"] = stages.usual_probability(values["stage"])
    now = clock.now()
    deal_id = insert_row(
        conn,
        deals,
        **values,
        position=0,
        lost_at_stage=None,
        created_at=now,
        updated_at=now,
        created_by=by,
    )
    _put_at(conn, deal_id, values["stage"], 0)
    if values["stage"] == WON:
        contact_records.make_customer(conn, values["contact_id"], by=by)
    return get(conn, deal_id)


def update(conn: Connection, deal_id: int, changes: dict[str, Any], *, by: str) -> dict[str, Any]:
    """Edit a deal. A stage change follows the stage rules, using the request's probability and
    close date when it has them, and goes to the top of its new column."""
    changes = changes if isinstance(changes, dict) else {}
    current = fetch(conn, deals, deal_id, what="Deal")
    if "stage" in changes and not stages.is_stage(changes["stage"]):
        # Only a new deal starts at Intro Call when no stage is given. An edit must name one.
        raise FieldErrors({"stage": "Choose a stage"})
    fields = merged(current, changes, FIELDS)
    stage_changes = fields["stage"] != current["stage"]
    if stage_changes:
        if "probability" not in changes:
            fields["probability"] = None
        if "close_date" not in changes and fields["stage"] in CLOSED:
            fields["close_date"] = clock.today()
    values = validate(DealIn, fields).model_dump()
    links_change = (values["organization_id"], values["contact_id"]) != (
        current["organization_id"],
        current["contact_id"],
    )
    _check_links(conn, values, check_match=links_change)
    if values["probability"] is None:
        values["probability"] = stages.usual_probability(values["stage"])

    new_stage = values.pop("stage")
    conn.execute(
        sql_update(deals)
        .where(deals.c.id == deal_id)
        .values(**values, updated_at=clock.now(), updated_by=by)
    )
    if new_stage != current["stage"]:
        renumber(conn, column_ids(conn, current["stage"], leave_out=deal_id))
        change_stage(
            conn,
            deal_id,
            new_stage,
            by=by,
            probability=values["probability"],
            close_date=values["close_date"],
        )
        _put_at(conn, deal_id, new_stage, 0)
    return get(conn, deal_id)
