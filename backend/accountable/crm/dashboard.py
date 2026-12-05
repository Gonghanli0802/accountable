"""Everything on the dashboard, from one request."""

from datetime import date, timedelta
from typing import Any

from sqlalchemy import Connection, select

from accountable import clock
from accountable.crm import activities as activity_records
from accountable.crm import stages
from accountable.crm.stages import LOST, OPEN_STAGES, WON
from accountable.crm.tables import activities, contacts, deals

FOLLOW_UP_DAYS = 7
RECENT_COUNT = 10
FUNNEL_STAGES = [*OPEN_STAGES, WON]


def expected_revenue(rows) -> int:
    """Value × probability, summed, rounded to the nearest dollar (half up)."""
    return (sum(row["value"] * row["probability"] for row in rows) + 50) // 100


def _month(day: date) -> tuple[int, int]:
    return (day.year, day.month)


def _months_back(today: date, count: int) -> list[tuple[int, int]]:
    """The last `count` months, oldest first, this month included."""
    year, month = today.year, today.month
    result = []
    for _ in range(count):
        result.append((year, month))
        month -= 1
        if month == 0:
            year, month = year - 1, 12
    return list(reversed(result))


def _all_deals(conn: Connection) -> list[dict[str, Any]]:
    return [dict(row._mapping) for row in conn.execute(select(deals))]


def figures(
    conn: Connection, today: date, all_deals: list[dict[str, Any]] | None = None
) -> dict[str, Any]:
    all_deals = _all_deals(conn) if all_deals is None else all_deals
    this_month = _month(today)
    last_month = _months_back(today, 2)[0]
    won = [d for d in all_deals if d["stage"] == WON]
    open_deals = [d for d in all_deals if d["stage"] in OPEN_STAGES]
    overdue = [
        row.follow_up_date
        for row in conn.execute(
            select(activities.c.follow_up_date).where(
                activities.c.follow_up_date.is_not(None),
                activities.c.done.is_(False),
                activities.c.follow_up_date < today,
            )
        )
    ]
    return {
        "revenue_won_this_month": sum(
            d["value"] for d in won if _month(d["close_date"]) == this_month
        ),
        "revenue_won_last_month": sum(
            d["value"] for d in won if _month(d["close_date"]) == last_month
        ),
        "open_pipeline": sum(d["value"] for d in open_deals),
        "open_deal_count": len(open_deals),
        "expected_revenue": expected_revenue(open_deals),
        "overdue_follow_ups": len(overdue),
        "oldest_overdue": min(overdue) if overdue else None,
    }


def months(
    conn: Connection, today: date, all_deals: list[dict[str, Any]] | None = None
) -> list[dict[str, Any]]:
    """Six months of revenue won, deals won and deals lost, by close date, with zeros for empty months."""
    all_deals = _all_deals(conn) if all_deals is None else all_deals
    rows: dict[tuple[int, int], dict[str, Any]] = {
        m: {"month": f"{m[0]:04d}-{m[1]:02d}", "revenue_won": 0, "deals_won": 0, "deals_lost": 0}
        for m in _months_back(today, 6)
    }
    for deal in all_deals:
        row = rows.get(_month(deal["close_date"]))
        if row is None:
            continue
        if deal["stage"] == WON:
            row["revenue_won"] += deal["value"]
            row["deals_won"] += 1
        elif deal["stage"] == LOST:
            row["deals_lost"] += 1
    return list(rows.values())


def _furthest(deal: dict[str, Any]) -> int | None:
    """The furthest stage a deal reached. A lost deal reached the stage it was lost at;
    one added straight into Lost has none and isn't counted."""
    if deal["stage"] == LOST:
        return stages.stage_index(deal["lost_at_stage"]) if deal["lost_at_stage"] else None
    return stages.stage_index(deal["stage"])


def funnel(conn: Connection, all_deals: list[dict[str, Any]] | None = None) -> list[dict[str, Any]]:
    """For each open stage and Won: the deals that reached it, their value, those still there, and those lost there."""
    all_deals = _all_deals(conn) if all_deals is None else all_deals
    rows = []
    for index, stage in enumerate(FUNNEL_STAGES):
        reached = [d for d in all_deals if (f := _furthest(d)) is not None and f >= index]
        rows.append(
            {
                "stage": stage,
                "reached": len(reached),
                "value": sum(d["value"] for d in reached),
                "still_here": sum(1 for d in all_deals if d["stage"] == stage),
                "lost_here": sum(
                    1 for d in all_deals if d["stage"] == LOST and d["lost_at_stage"] == stage
                ),
            }
        )
    return rows


def follow_ups(conn: Connection, today: date) -> dict[str, list[dict[str, Any]]]:
    """Follow-ups not done that are overdue, due today, or due in the next 7 days, soonest first."""
    query = (
        select(activities, contacts.c.name.label("contact_name"), deals.c.name.label("deal_name"))
        .outerjoin(contacts, contacts.c.id == activities.c.contact_id)
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
        .where(
            activities.c.follow_up_date.is_not(None),
            activities.c.done.is_(False),
            activities.c.follow_up_date <= today + timedelta(days=FOLLOW_UP_DAYS),
        )
        .order_by(activities.c.follow_up_date, activities.c.occurred_at, activities.c.id)
    )
    groups: dict[str, list[dict[str, Any]]] = {"overdue": [], "today": [], "coming_up": []}
    for row in conn.execute(query):
        item = dict(row._mapping)
        due = item["follow_up_date"]
        groups["overdue" if due < today else "today" if due == today else "coming_up"].append(item)
    return groups


def recent(conn: Connection, limit: int = RECENT_COUNT) -> list[dict[str, Any]]:
    """The newest activities of every type, stage changes included."""
    return activity_records.timeline(conn)[:limit]


def dashboard(conn: Connection) -> dict[str, Any]:
    today = clock.today()
    all_deals = _all_deals(conn)
    return {
        "today": today,
        "figures": figures(conn, today, all_deals),
        "months": months(conn, today, all_deals),
        "funnel": funnel(conn, all_deals),
        "follow_ups": follow_ups(conn, today),
        "recent": recent(conn),
    }
