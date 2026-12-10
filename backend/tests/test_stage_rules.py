"""The six stage rules, through a move, an edit, and adding a deal in a column."""

from datetime import date

from sqlalchemy import select

from accountable.crm import activities, contacts, deals
from accountable.crm.tables import activities as activities_table
from conftest import BY, NOW, TODAY


def stage_changes(conn, deal_id):
    return [a for a in activities.timeline(conn, deal_id=deal_id) if a["type"] == "stage_change"]


def test_every_move_takes_the_new_stages_usual_probability(conn, make):
    deal = make.deal(stage="demo", probability=33)
    assert deal["probability"] == 33  # set by hand
    moved = deals.move(conn, deal["id"], {"stage": "pilot_results", "index": 0}, by=BY)
    assert moved["probability"] == 60
    moved = deals.move(conn, deal["id"], {"stage": "lost", "index": 0}, by=BY)
    assert moved["probability"] == 0
    moved = deals.move(conn, deal["id"], {"stage": "won", "index": 0}, by=BY)
    assert moved["probability"] == 100


def test_a_move_logs_a_stage_change_linked_to_the_deal_and_its_main_contact(conn, make):
    deal = make.deal(stage="demo")
    deals.move(conn, deal["id"], {"stage": "pilot_planning_pricing", "index": 0}, by=BY)
    [entry] = stage_changes(conn, deal["id"])
    assert entry["description"] == "Moved from Demo to Pilot Planning & Pricing"
    assert entry["deal_id"] == deal["id"]
    assert entry["contact_id"] == deal["contact_id"]
    assert (entry["from_stage"], entry["to_stage"]) == ("demo", "pilot_planning_pricing")
    assert entry["occurred_at"] == NOW
    # It shows in the contact's timeline too.
    assert entry["id"] in [
        a["id"] for a in activities.timeline(conn, contact_id=deal["contact_id"])
    ]


def test_a_move_of_a_deal_with_no_contact_links_the_entry_to_the_deal_alone(conn, make):
    from accountable.crm import deletes

    deal = make.deal(stage="demo")
    deletes.delete(conn, "contact", deal["contact_id"], by=BY)
    deals.move(conn, deal["id"], {"stage": "intro_call", "index": 0}, by=BY)
    [entry] = stage_changes(conn, deal["id"])
    assert entry["contact_id"] is None
    assert entry["description"] == "Moved from Demo to Intro Call"


def test_won_or_lost_sets_the_close_date_to_today(conn, make):
    deal = make.deal(stage="demo", close_date="2026-12-31")
    assert deals.move(conn, deal["id"], {"stage": "won", "index": 0}, by=BY)["close_date"] == TODAY
    other = make.deal(stage="demo", close_date="2026-12-31")
    assert (
        deals.move(conn, other["id"], {"stage": "lost", "index": 0}, by=BY)["close_date"] == TODAY
    )


def test_through_an_edit_a_close_date_given_in_the_same_request_is_kept(conn, make):
    deal = make.deal(stage="demo", close_date="2026-12-31")
    edited = deals.update(conn, deal["id"], {"stage": "won", "close_date": "2026-06-10"}, by=BY)
    assert edited["close_date"] == date(2026, 6, 10)
    assert edited["probability"] == 100
    # Without one, the rule's value is used.
    other = make.deal(stage="demo", close_date="2026-12-31")
    assert deals.update(conn, other["id"], {"stage": "lost"}, by=BY)["close_date"] == TODAY


def test_through_an_edit_a_probability_given_in_the_same_request_is_kept(conn, make):
    deal = make.deal(stage="demo")
    assert (
        deals.update(conn, deal["id"], {"stage": "pilot_results", "probability": 55}, by=BY)[
            "probability"
        ]
        == 55
    )
    assert deals.update(conn, deal["id"], {"stage": "demo"}, by=BY)["probability"] == 20


def test_won_makes_the_main_contact_a_customer(conn, make):
    contact = make.contact(status="qualified")
    deal = make.deal(contact, stage="procurement_contracting")
    deals.move(conn, deal["id"], {"stage": "won", "index": 0}, by=BY)
    assert contacts.get(conn, contact["id"])["status"] == "customer"


def test_won_with_no_main_contact_changes_no_contact(conn, make):
    from accountable.crm import deletes

    bystander = make.contact(status="lead")
    deal = make.deal(stage="demo")
    deletes.delete(conn, "contact", deal["contact_id"], by=BY)
    deals.move(conn, deal["id"], {"stage": "won", "index": 0}, by=BY)
    assert contacts.get(conn, bystander["id"])["status"] == "lead"
    assert all(c["status"] != "customer" for c in contacts.list_all(conn))


def test_lost_records_the_stage_it_was_lost_at(conn, make):
    deal = make.deal(stage="pilot_results")
    assert (
        deals.move(conn, deal["id"], {"stage": "lost", "index": 0}, by=BY)["lost_at_stage"]
        == "pilot_results"
    )


def test_won_to_lost_records_procurement_and_contracting(conn, make):
    deal = make.deal(stage="demo")
    deals.move(conn, deal["id"], {"stage": "won", "index": 0}, by=BY)
    assert (
        deals.move(conn, deal["id"], {"stage": "lost", "index": 0}, by=BY)["lost_at_stage"]
        == "procurement_contracting"
    )


def test_reopening_keeps_the_close_date_and_the_customer_and_clears_lost_at(conn, make):
    contact = make.contact()
    deal = make.deal(contact, stage="demo")
    deals.move(conn, deal["id"], {"stage": "won", "index": 0}, by=BY)
    reopened = deals.move(conn, deal["id"], {"stage": "pilot_results", "index": 0}, by=BY)
    assert reopened["close_date"] == TODAY
    assert reopened["probability"] == 60
    assert reopened["lost_at_stage"] is None
    assert contacts.get(conn, contact["id"])["status"] == "customer"

    lost = make.deal(stage="demo", close_date="2026-12-31")
    deals.move(conn, lost["id"], {"stage": "lost", "index": 0}, by=BY)
    reopened = deals.move(conn, lost["id"], {"stage": "intro_call", "index": 0}, by=BY)
    assert reopened["lost_at_stage"] is None
    assert reopened["close_date"] == TODAY
    assert [e["description"] for e in stage_changes(conn, lost["id"])] == [
        "Moved from Lost to Intro Call",
        "Moved from Demo to Lost",
    ]


def test_lost_to_won_clears_lost_at_and_makes_a_customer(conn, make):
    contact = make.contact()
    deal = make.deal(contact, stage="demo")
    deals.move(conn, deal["id"], {"stage": "lost", "index": 0}, by=BY)
    won = deals.move(conn, deal["id"], {"stage": "won", "index": 0}, by=BY)
    assert won["lost_at_stage"] is None
    assert contacts.get(conn, contact["id"])["status"] == "customer"


def test_a_deal_added_in_a_column_takes_that_stage_and_logs_nothing(conn, make):
    deal = make.deal(stage="pilot_results")
    assert deal["stage"] == "pilot_results"
    assert deal["probability"] == 60
    assert stage_changes(conn, deal["id"]) == []
    assert make.deal()["stage"] == "intro_call"


def test_a_deal_added_in_won_or_lost_follows_rules_3_and_4(conn, make):
    contact = make.contact(status="lead")
    won = deals.create(
        conn,
        {
            "name": "Straight to won",
            "organization_id": contact["organization_id"],
            "contact_id": contact["id"],
            "value": 5000,
            "stage": "won",
        },
        by=BY,
    )
    assert won["close_date"] == TODAY
    assert won["probability"] == 100
    assert contacts.get(conn, contact["id"])["status"] == "customer"
    assert stage_changes(conn, won["id"]) == []

    lost = make.deal(stage="lost", close_date=None)
    assert lost["close_date"] == TODAY
    assert lost["probability"] == 0
    assert lost["lost_at_stage"] is None  # added straight into Lost: not counted in the funnel


def test_a_move_within_a_column_changes_only_positions_and_logs_nothing(conn, make):
    first = make.deal(stage="demo", probability=33)
    second = make.deal(stage="demo")
    before = deals.get(conn, first["id"])
    moved = deals.move(conn, first["id"], {"stage": "demo", "index": 0}, by=BY)
    assert moved["position"] == 0
    assert deals.get(conn, second["id"])["position"] == 1
    assert moved["probability"] == 33
    assert moved["close_date"] == before["close_date"]
    assert (
        conn.execute(
            select(activities_table.c.id).where(activities_table.c.type == "stage_change")
        ).first()
        is None
    )


def test_a_stage_change_through_an_edit_goes_to_the_top_of_the_new_column(conn, make):
    make.deal(stage="pilot_results")
    deal = make.deal(stage="demo")
    edited = deals.update(conn, deal["id"], {"stage": "pilot_results"}, by=BY)
    assert edited["position"] == 0
    assert [e["description"] for e in stage_changes(conn, deal["id"])] == [
        "Moved from Demo to Pilot & Results"
    ]
