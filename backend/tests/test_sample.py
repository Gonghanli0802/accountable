"""The sample data, loaded on several dates (plan, risk 7)."""

from collections import Counter
from datetime import date, timedelta

import pytest

from accountable.crm import activities, contacts, deals, organizations, sample, stages

LOAD_DATES = [
    date(2026, 6, 15),
    date(2027, 3, 31),
    date(2027, 1, 1),
    date(2028, 2, 29),
    date.today(),
]


def load(conn, today):
    sample.load_sample(conn, today)
    return (
        organizations.list_all(conn),
        contacts.list_all(conn),
        deals.list_all(conn),
        activities.timeline(conn),
    )


def months_back(today, n):
    year, month = today.year, today.month - n
    while month < 1:
        month += 12
        year -= 1
    return (year, month)


@pytest.mark.parametrize("today", LOAD_DATES, ids=str)
def test_sample_data(conn, today):
    orgs, people, all_deals, all_activities = load(conn, today)

    assert len(orgs) == 6
    assert len(people) == 15
    assert Counter(c["status"] for c in people) == {"lead": 6, "qualified": 4, "customer": 5}
    assert len(all_deals) == 12
    assert len(all_activities) == 30
    assert {o["industry"] for o in orgs} == {
        "Cardiac rehab",
        "Pulmonary rehab",
        "Cancer survivorship exercise",
        "Falls prevention",
        "Community wellness center",
        "Cardiac and pulmonary rehab",
    }

    by_stage = Counter(d["stage"] for d in all_deals)
    assert all(by_stage[s] == 1 for s in stages.OPEN_STAGES)
    assert by_stage["won"] == 4 and by_stage["lost"] == 2
    lost_at = sorted(d["lost_at_stage"] for d in all_deals if d["stage"] == "lost")
    assert lost_at == ["follow_up_intro_call", "pilot_results"]

    assert all(10_000 <= d["value"] <= 150_000 for d in all_deals)
    assert (
        sum(
            1
            for o in orgs
            if o["open_deal_count"] == 0
            and not any(d["organization_id"] == o["id"] for d in all_deals)
        )
        == 1
    )
    set_by_hand = [d for d in all_deals if d["probability"] != stages.usual_probability(d["stage"])]
    assert len(set_by_hand) == 1 and stages.is_open(set_by_hand[0]["stage"])

    # Main contacts of won deals are customers, and every main contact belongs to their deal's organization.
    status = {c["id"]: c["status"] for c in people}
    assert all(status[d["contact_id"]] == "customer" for d in all_deals if d["stage"] == "won")
    org_of = {c["id"]: c["organization_id"] for c in people}
    assert all(org_of[d["contact_id"]] == d["organization_id"] for d in all_deals)
    assert all(1 <= Counter(org_of.values())[o["id"]] <= 4 for o in orgs)

    # Exactly two late deals, 1 and 3 weeks late; the other open deals close in 1 to 4 months.
    late = sorted(
        (today - d["close_date"]).days
        for d in all_deals
        if stages.is_open(d["stage"]) and d["close_date"] < today
    )
    assert late == [7, 21]
    ahead = [
        (d["close_date"] - today).days
        for d in all_deals
        if stages.is_open(d["stage"]) and d["close_date"] >= today
    ]
    assert all(28 <= n <= 124 for n in ahead)

    # Won deals closed 0 to 5 months ago, in different months, inside the six-month window.
    window = {months_back(today, n) for n in range(6)}
    won_months = [
        (d["close_date"].year, d["close_date"].month) for d in all_deals if d["stage"] == "won"
    ]
    assert len(set(won_months)) == 4
    assert set(won_months) <= window
    assert all(d["close_date"] <= today for d in all_deals if not stages.is_open(d["stage"]))
    assert (today.year, today.month) in won_months

    # Follow-ups: four overdue, three due within 7 days (today included), two done.
    follow_ups = [a for a in all_activities if a["follow_up_date"] is not None]
    overdue = [a for a in follow_ups if not a["done"] and a["follow_up_date"] < today]
    soon = [
        a
        for a in follow_ups
        if not a["done"] and today <= a["follow_up_date"] <= today + timedelta(days=7)
    ]
    assert (len(overdue), len(soon), sum(a["done"] for a in follow_ups)) == (4, 3, 2)

    # A mix of types, with stage changes for deals that moved through several stages.
    types = Counter(a["type"] for a in all_activities)
    assert set(types) == {"note", "call", "email", "stage_change"}
    assert all(a["contact_id"] or a["deal_id"] for a in all_activities)


@pytest.mark.parametrize("today", LOAD_DATES, ids=str)
def test_the_funnel_gives_12_11_9_8_7_5_4(conn, today):
    from accountable.crm import dashboard

    sample.load_sample(conn, today)
    funnel = dashboard.funnel(conn)
    assert [row["reached"] for row in funnel] == [12, 11, 9, 8, 7, 5, 4]


def test_delete_all_leaves_no_rows(conn):
    sample.load_sample(conn, date(2026, 6, 15))
    sample.delete_all(conn)
    assert organizations.list_all(conn) == [] and contacts.list_all(conn) == []
    assert deals.list_all(conn) == [] and activities.timeline(conn) == []
