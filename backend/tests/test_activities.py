"""Activities: their links, timelines, done, and what an edit can't change."""

from datetime import datetime

import pytest

from accountable.crm import activities, deals
from accountable.errors import FieldErrors, RuleBroken
from conftest import BY


def test_an_activity_on_a_deal_is_linked_to_its_main_contact_at_that_moment(conn, make):
    org = make.org()
    ana, ben = make.contact(org), make.contact(org)
    deal = make.deal(ana)
    logged = make.activity(deal=deal)
    assert (logged["deal_id"], logged["contact_id"]) == (deal["id"], ana["id"])
    deals.update(conn, deal["id"], {"contact_id": ben["id"]}, by=BY)
    assert activities.get(conn, logged["id"])["contact_id"] == ana["id"]
    assert make.activity(deal=deal)["contact_id"] == ben["id"]


def test_an_activity_on_a_contact_is_linked_to_the_contact_only(make):
    contact = make.contact()
    make.deal(contact)
    logged = make.activity(contact=contact)
    assert (logged["contact_id"], logged["deal_id"]) == (contact["id"], None)


def test_an_activity_needs_a_contact_or_a_deal(conn):
    with pytest.raises(FieldErrors) as error:
        activities.create(
            conn, {"type": "call", "description": "Hi", "occurred_at": "2026-06-01T10:00"}, by=BY
        )
    assert error.value.errors == {"contact_id": "Choose a contact or a deal"}


def test_a_contacts_timeline_includes_activities_from_their_deals_with_the_deal_name(conn, make):
    contact = make.contact()
    deal = make.deal(contact, name="Pilot")
    on_deal = make.activity(deal=deal, occurred_at="2026-06-02T09:00")
    own = make.activity(contact=contact, occurred_at="2026-06-01T09:00")
    timeline = activities.timeline(conn, contact_id=contact["id"])
    assert [a["id"] for a in timeline] == [on_deal["id"], own["id"]]
    assert timeline[0]["deal_name"] == "Pilot"
    assert [a["id"] for a in activities.timeline(conn, deal_id=deal["id"])] == [on_deal["id"]]


def test_timelines_are_newest_first_with_ties_broken_by_when_they_were_created(conn, make):
    contact = make.contact()
    older = make.activity(contact=contact, occurred_at="2026-06-01T09:00")
    tie_first = make.activity(contact=contact, occurred_at="2026-06-03T09:00")
    tie_second = make.activity(contact=contact, occurred_at="2026-06-03T09:00")
    newest = make.activity(contact=contact, occurred_at="2026-06-04T09:00")
    assert [a["id"] for a in activities.timeline(conn, contact_id=contact["id"])] == [
        newest["id"],
        tie_second["id"],
        tie_first["id"],
        older["id"],
    ]


def test_done_can_be_set_and_cleared(conn, make):
    logged = make.activity(contact=make.contact(), follow_up_date="2026-06-20")
    assert logged["done"] is False
    assert activities.update(conn, logged["id"], {"done": True}, by=BY)["done"] is True
    assert activities.update(conn, logged["id"], {"done": False}, by=BY)["done"] is False


def test_an_edit_changes_type_description_date_and_follow_up(conn, make):
    logged = make.activity(contact=make.contact())
    edited = activities.update(
        conn,
        logged["id"],
        {
            "type": "email",
            "description": "Sent the deck",
            "occurred_at": "2026-06-10T14:30",
            "follow_up_date": "2026-06-17",
        },
        by=BY,
    )
    assert edited["type"] == "email"
    assert edited["description"] == "Sent the deck"
    assert edited["occurred_at"] == datetime(2026, 6, 10, 14, 30)
    assert edited["follow_up_date"].isoformat() == "2026-06-17"
    assert (
        activities.update(conn, logged["id"], {"follow_up_date": None}, by=BY)["follow_up_date"]
        is None
    )


def test_an_activity_cant_be_moved_to_another_contact_or_deal(conn, make):
    contact = make.contact()
    logged = make.activity(contact=contact)
    with pytest.raises(RuleBroken):
        activities.update(conn, logged["id"], {"contact_id": make.contact()["id"]}, by=BY)
    with pytest.raises(RuleBroken):
        activities.update(conn, logged["id"], {"deal_id": make.deal()["id"]}, by=BY)
    # Sending the same links back is fine.
    assert (
        activities.update(
            conn, logged["id"], {"contact_id": contact["id"], "deal_id": None}, by=BY
        )["contact_id"]
        == contact["id"]
    )


def test_a_note_cant_become_a_stage_change(conn, make):
    logged = make.activity(contact=make.contact())
    with pytest.raises(FieldErrors):
        activities.update(conn, logged["id"], {"type": "stage_change"}, by=BY)
