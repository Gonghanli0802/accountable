"""Each rule in the spec's delete table: the preview's counts, then exactly what's deleted and kept."""

import pytest
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError

from accountable.crm import activities, contacts, deals, deletes, organizations
from accountable.crm.tables import activities as activities_table
from accountable.crm.tables import contacts as contacts_table
from accountable.crm.tables import deals as deals_table
from accountable.crm.tables import organizations as organizations_table
from accountable.errors import NotFound, RuleBroken
from conftest import BY


def ids(conn, table):
    return set(conn.scalars(select(table.c.id)))


@pytest.fixture
def world(conn, make):
    """Lakeside has 3 contacts and 2 deals (with 4 activities, 1 a stage change). Ana also has 2 activities of her own.
    Elsewhere: another organization with a contact, a deal and an activity, which no delete here may touch."""
    lakeside = make.org(name="Lakeside Cardiac Rehab")
    ana, ben, cy = (make.contact(lakeside, name=n) for n in ("Ana", "Ben", "Cy"))
    big = make.deal(ana, name="Big deal", stage="demo")
    small = make.deal(ben, name="Small deal")
    deals.move(
        conn, big["id"], {"stage": "pilot_results", "index": 0}, by=BY
    )  # a stage change, linked to Ana
    on_big = make.activity(deal=big)
    on_small = [make.activity(deal=small), make.activity(deal=small)]
    ana_own = [make.activity(contact=ana), make.activity(contact=ana)]
    other_org = make.org(name="Elsewhere")
    other_contact = make.contact(other_org)
    other_deal = make.deal(other_contact)
    other_activity = make.activity(deal=other_deal)
    return {
        "lakeside": lakeside,
        "ana": ana,
        "ben": ben,
        "cy": cy,
        "big": big,
        "small": small,
        "on_big": on_big,
        "on_small": on_small,
        "ana_own": ana_own,
        "other_org": other_org,
        "other_contact": other_contact,
        "other_deal": other_deal,
        "other_activity": other_activity,
    }


def test_deleting_an_organization(conn, world):
    preview = deletes.preview(conn, "organization", world["lakeside"]["id"])
    assert preview["name"] == "Lakeside Cardiac Rehab"
    assert preview["deletes"] == {"deals": 2, "activities": 4}
    assert preview["keeps"] == {"contacts": 3, "deals": 0}

    activities_before = ids(conn, activities_table)
    done = deletes.delete(conn, "organization", world["lakeside"]["id"], by=BY)
    assert done["deletes"] == preview["deletes"] and done["keeps"] == preview["keeps"]

    assert world["lakeside"]["id"] not in ids(conn, organizations_table)
    assert ids(conn, deals_table) == {world["other_deal"]["id"]}
    # Its contacts stay, with no organization.
    for key in ("ana", "ben", "cy"):
        assert contacts.get(conn, world[key]["id"])["organization_id"] is None
    # Activities logged only on those contacts are kept; every activity on the deals goes.
    assert len(activities_before) - len(ids(conn, activities_table)) == 4
    for a in world["ana_own"]:
        assert activities.get(conn, a["id"])["contact_id"] == world["ana"]["id"]
    assert world["other_activity"]["id"] in ids(conn, activities_table)


def test_deleting_a_contact(conn, world):
    preview = deletes.preview(conn, "contact", world["ana"]["id"])
    assert preview["name"] == "Ana"
    assert preview["deletes"] == {"deals": 0, "activities": 2}
    assert preview["keeps"] == {"contacts": 0, "deals": 1}

    done = deletes.delete(conn, "contact", world["ana"]["id"], by=BY)
    assert done["deletes"] == preview["deletes"] and done["keeps"] == preview["keeps"]

    assert world["ana"]["id"] not in ids(conn, contacts_table)
    # Her own activities (no deal) go.
    remaining = ids(conn, activities_table)
    assert not {a["id"] for a in world["ana_own"]} & remaining
    # Her deal stays with no main contact, and its activities stay on the deal with the contact link removed.
    big = deals.get(conn, world["big"]["id"])
    assert big["contact_id"] is None
    on_big = activities.timeline(conn, deal_id=big["id"])
    assert len(on_big) == 2  # the stage change and the note
    assert all(a["contact_id"] is None for a in on_big)
    # Nothing else changes.
    assert deals.get(conn, world["small"]["id"])["contact_id"] == world["ben"]["id"]


def test_deleting_a_deal_deletes_every_activity_on_it(conn, world):
    preview = deletes.preview(conn, "deal", world["big"]["id"])
    assert preview["name"] == "Big deal"
    assert preview["deletes"] == {"deals": 0, "activities": 2}  # stage change included
    assert preview["keeps"] == {"contacts": 0, "deals": 0}
    done = deletes.delete(conn, "deal", world["big"]["id"], by=BY)
    assert done["deletes"] == preview["deletes"]
    assert world["big"]["id"] not in ids(conn, deals_table)
    assert activities.timeline(conn, deal_id=world["big"]["id"]) == []
    assert contacts.get(conn, world["ana"]["id"])  # the contact stays
    assert len(activities.timeline(conn, contact_id=world["ana"]["id"])) == 2


def test_deleting_a_deal_keeps_its_column_tidy(conn, make):
    contact = make.contact()
    _, middle, _ = (make.deal(contact, stage="demo") for _ in range(3))
    deletes.delete(conn, "deal", middle["id"], by=BY)
    positions = sorted(d["position"] for d in deals.list_all(conn) if d["stage"] == "demo")
    assert positions == [0, 1]


def test_an_activity_goes_on_its_own(conn, world):
    before = ids(conn, activities_table)
    deletes.delete(conn, "activity", world["on_big"]["id"], by=BY)
    assert ids(conn, activities_table) == before - {world["on_big"]["id"]}
    assert deals.get(conn, world["big"]["id"])


def test_a_stage_change_cant_be_deleted_or_change_type(conn, world):
    [stage_change] = [
        a
        for a in activities.timeline(conn, deal_id=world["big"]["id"])
        if a["type"] == "stage_change"
    ]
    with pytest.raises(RuleBroken):
        deletes.delete(conn, "activity", stage_change["id"], by=BY)
    with pytest.raises(RuleBroken):
        activities.update(conn, stage_change["id"], {"type": "note"}, by=BY)
    assert activities.get(conn, stage_change["id"])["type"] == "stage_change"


def test_editing_a_stage_change_works_and_leaves_the_deals_stage(conn, world):
    [stage_change] = [
        a
        for a in activities.timeline(conn, deal_id=world["big"]["id"])
        if a["type"] == "stage_change"
    ]
    edited = activities.update(
        conn,
        stage_change["id"],
        {
            "description": "Moved after the pilot review",
            "occurred_at": "2026-06-14T16:00",
            "follow_up_date": "2026-06-20",
        },
        by=BY,
    )
    assert edited["description"] == "Moved after the pilot review"
    assert edited["follow_up_date"].isoformat() == "2026-06-20"
    assert edited["type"] == "stage_change"
    assert deals.get(conn, world["big"]["id"])["stage"] == "pilot_results"


def test_previews_and_deletes_of_missing_records_are_not_found(conn):
    for kind in ("organization", "contact", "deal", "activity"):
        with pytest.raises(NotFound):
            deletes.preview(conn, kind, 999)
        with pytest.raises(NotFound):
            deletes.delete(conn, kind, 999, by=BY)


def test_counts_leave_out_nothing_for_an_empty_organization(conn, make):
    org = make.org(name="Empty")
    preview = deletes.preview(conn, "organization", org["id"])
    assert preview["deletes"] == {"deals": 0, "activities": 0}
    assert preview["keeps"] == {"contacts": 0, "deals": 0}
    deletes.delete(conn, "organization", org["id"], by=BY)
    assert organizations.list_all(conn) == []


def test_foreign_keys_are_on(engine):
    with engine.connect() as connection:
        assert connection.execute(text("PRAGMA foreign_keys")).scalar() == 1
    with pytest.raises(IntegrityError), engine.begin() as connection:
        connection.execute(
            contacts_table.insert().values(
                organization_id=12345,
                name="Nobody",
                email="n@example.org",
                status="lead",
                created_at=func.now(),
                updated_at=func.now(),
            )
        )
