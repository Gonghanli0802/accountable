"""The dashboard's figures, for a small dataset worked out by hand. Today is 15 Jun 2026."""

from datetime import date
from itertools import pairwise

import pytest

from accountable.crm import dashboard, deals
from conftest import BY, TODAY


@pytest.fixture
def data(conn, make):
    contact = make.contact()

    def deal(name, stage, value, close, probability=None):
        fields = {"name": name, "stage": stage, "value": value, "close_date": close}
        if probability is not None:
            fields["probability"] = probability
        return make.deal(contact, **fields)

    def lost_at(name, stage, value, close):
        d = deal(name, stage, value, "2026-12-31")
        deals.move(conn, d["id"], {"stage": "lost", "index": 0}, by=BY)
        return deals.update(conn, d["id"], {"close_date": close}, by=BY)

    # Won: two this month, one last month, one five months ago, one seven months ago (outside the window).
    deal("W1", "won", 30000, "2026-06-10")
    deal("W2", "won", 20000, "2026-06-01")
    deal("W3", "won", 25000, "2026-05-20")
    deal("W4", "won", 7000, "2026-01-05")
    deal("W5", "won", 99000, "2025-12-31")
    # Lost: at Demo, at Intro Call, and one added straight into Lost (not in the funnel).
    lost_at("L1", "demo", 4000, "2026-04-10")
    lost_at("L2", "intro_call", 1000, "2026-06-02")
    deal("L3", "lost", 500, "2026-03-03")
    # Open: one late, one with a probability set by hand.
    deal("O1", "intro_call", 10000, "2026-08-01")
    deal("O2", "demo", 50000, "2026-06-14")
    deal("O3", "pilot_results", 33333, "2026-07-01", probability=61)
    deal("O4", "procurement_contracting", 12345, "2026-09-01")

    follow_ups = {}
    for key, due, done in [
        ("F1", "2026-06-10", False),
        ("F2", "2026-06-14", False),
        ("F3", "2026-06-15", False),
        ("F4", "2026-06-22", False),  # exactly 7 days ahead: shown
        ("F5", "2026-06-23", False),  # 8 days ahead: left out
        ("F6", "2026-06-12", True),  # done: left out
        ("F7", "2026-06-16", False),
    ]:
        follow_ups[key] = make.activity(
            contact=contact,
            description=key,
            follow_up_date=due,
            done=done,
            occurred_at="2026-06-01T09:00",
        )
    return follow_ups


def test_figures(conn, data):
    figures = dashboard.figures(conn, TODAY)
    assert figures["revenue_won_this_month"] == 50000
    assert figures["revenue_won_last_month"] == 25000
    assert figures["open_pipeline"] == 105678
    assert figures["open_deal_count"] == 4
    # 10000×5% + 50000×20% + 33333×61% + 12345×85% = 41326.38
    assert figures["expected_revenue"] == 41326
    assert figures["overdue_follow_ups"] == 2
    assert figures["oldest_overdue"] == date(2026, 6, 10)


def test_expected_revenue_rounds_to_the_nearest_dollar():
    assert dashboard.expected_revenue([{"value": 50, "probability": 1}]) == 1  # 0.50 rounds up
    assert dashboard.expected_revenue([{"value": 49, "probability": 1}]) == 0
    assert dashboard.expected_revenue([{"value": 33333, "probability": 61}]) == 20333


def test_six_months_with_zeros_and_nothing_from_seven_months_ago(conn, data):
    assert dashboard.months(conn, TODAY) == [
        {"month": "2026-01", "revenue_won": 7000, "deals_won": 1, "deals_lost": 0},
        {"month": "2026-02", "revenue_won": 0, "deals_won": 0, "deals_lost": 0},
        {"month": "2026-03", "revenue_won": 0, "deals_won": 0, "deals_lost": 1},
        {"month": "2026-04", "revenue_won": 0, "deals_won": 0, "deals_lost": 1},
        {"month": "2026-05", "revenue_won": 25000, "deals_won": 1, "deals_lost": 0},
        {"month": "2026-06", "revenue_won": 50000, "deals_won": 2, "deals_lost": 1},
    ]


def test_months_cross_the_new_year(conn):
    assert [m["month"] for m in dashboard.months(conn, date(2027, 2, 28))] == [
        "2026-09",
        "2026-10",
        "2026-11",
        "2026-12",
        "2027-01",
        "2027-02",
    ]


def test_the_funnel(conn, data):
    rows = [
        (r["stage"], r["reached"], r["still_here"], r["lost_here"], r["value"])
        for r in dashboard.funnel(conn)
    ]
    assert rows == [
        ("intro_call", 11, 1, 1, 291678),
        ("follow_up_intro_call", 9, 0, 0, 280678),
        ("demo", 9, 1, 1, 280678),
        ("pilot_planning_pricing", 7, 0, 0, 226678),
        ("pilot_results", 7, 1, 0, 226678),
        ("procurement_contracting", 6, 1, 0, 193345),
        ("won", 5, 5, 0, 181000),
    ]
    assert_funnel_adds_up(dashboard.funnel(conn))


def assert_funnel_adds_up(rows):
    for here, following in pairwise(rows):
        assert here["reached"] == here["still_here"] + here["lost_here"] + following["reached"], (
            here["stage"]
        )


def test_the_funnel_adds_up_after_reopening_won_to_lost_and_straight_into_lost(conn, make):
    contact = make.contact()
    reopened = make.deal(contact, stage="demo")
    deals.move(conn, reopened["id"], {"stage": "won", "index": 0}, by=BY)
    deals.move(conn, reopened["id"], {"stage": "pilot_results", "index": 0}, by=BY)
    won_then_lost = make.deal(contact, stage="pilot_planning_pricing")
    deals.move(conn, won_then_lost["id"], {"stage": "won", "index": 0}, by=BY)
    deals.move(conn, won_then_lost["id"], {"stage": "lost", "index": 0}, by=BY)
    lost_then_reopened = make.deal(contact, stage="demo")
    deals.move(conn, lost_then_reopened["id"], {"stage": "lost", "index": 0}, by=BY)
    deals.move(conn, lost_then_reopened["id"], {"stage": "intro_call", "index": 0}, by=BY)
    make.deal(contact, stage="lost")  # not counted

    rows = dashboard.funnel(conn)
    assert_funnel_adds_up(rows)
    assert [r["reached"] for r in rows] == [3, 2, 2, 2, 2, 1, 0]
    assert rows[5]["lost_here"] == 1  # Won to Lost counts as lost at Procurement & Contracting


def test_follow_ups_in_three_groups_soonest_first(conn, data):
    groups = dashboard.follow_ups(conn, TODAY)
    assert [a["description"] for a in groups["overdue"]] == ["F1", "F2"]
    assert [a["description"] for a in groups["today"]] == ["F3"]
    assert [a["description"] for a in groups["coming_up"]] == ["F7", "F4"]
    assert groups["overdue"][0]["contact_name"]


def test_the_ten_newest_activities_stage_changes_included(conn, data, make):
    for day in range(1, 8):
        make.activity(
            contact=make.contact(), description=f"Note {day}", occurred_at=f"2026-06-0{day}T12:00"
        )
    recent = dashboard.recent(conn)
    assert len(recent) == 10
    occurred = [a["occurred_at"] for a in recent]
    assert occurred == sorted(occurred, reverse=True)
    # The two moves to Lost happened now, so they're the newest.
    assert [a["type"] for a in recent[:2]] == ["stage_change", "stage_change"]
    assert recent[0]["description"] == "Moved from Intro Call to Lost"


def test_an_empty_database_gives_zeros_and_empty_lists(conn):
    result = dashboard.dashboard(conn)
    assert result["today"] == TODAY
    assert result["figures"] == {
        "revenue_won_this_month": 0,
        "revenue_won_last_month": 0,
        "open_pipeline": 0,
        "open_deal_count": 0,
        "expected_revenue": 0,
        "overdue_follow_ups": 0,
        "oldest_overdue": None,
    }
    assert len(result["months"]) == 6
    assert all(m["revenue_won"] == m["deals_won"] == m["deals_lost"] == 0 for m in result["months"])
    assert [(r["reached"], r["value"]) for r in result["funnel"]] == [(0, 0)] * 7
    assert result["follow_ups"] == {"overdue": [], "today": [], "coming_up": []}
    assert result["recent"] == []


def test_the_dashboard_endpoint(client):
    body = client.get("/api/dashboard").json()
    assert body["today"] == "2026-06-15"
    assert len(body["months"]) == 6 and len(body["funnel"]) == 7
