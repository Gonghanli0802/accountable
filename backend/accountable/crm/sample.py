"""The CRM's sample data, with every date set relative to the day it's loaded (spec, concern 10).

6 organizations (community clinical exercise programs), 15 contacts, 12 deals and 30 activities.
The people, programs and websites are made up; the websites use the reserved .example domain.
"""

import calendar
from datetime import date, datetime, time, timedelta
from typing import Any

from sqlalchemy import Connection, delete, insert

from accountable import clock
from accountable.crm.records import insert_row
from accountable.crm.stages import stage_name
from accountable.crm.tables import activities, contacts, deals, organizations

ORGANIZATIONS = [
    # key, name, industry, website, notes
    (
        "lakeside",
        "Lakeside Cardiac Rehab",
        "Cardiac rehab",
        "https://lakesidecardiac.example",
        "Hospital-run phase II and III cardiac rehab across three sites.\nUses paper attendance sheets today.",
    ),
    (
        "northgate",
        "Northgate Pulmonary Rehab",
        "Pulmonary rehab",
        "https://northgatepulmonary.example",
        "Outpatient pulmonary rehab. Two respiratory therapists and one exercise physiologist.",
    ),
    (
        "thrive",
        "Thrive After Cancer Exercise",
        "Cancer survivorship exercise",
        "https://thriveafter.example",
        "Twelve-week exercise program for people after cancer treatment, run with the regional cancer center.",
    ),
    (
        "steady",
        "Steady Steps Falls Prevention",
        "Falls prevention",
        None,
        "Balance and strength classes for older adults in community halls.",
    ),
    (
        "riverbend",
        "Riverbend Community Wellness Center",
        "Community wellness center",
        "https://riverbendwellness.example",
        "Large community center with a medically supervised exercise floor.",
    ),
    (
        "harbor",
        "Harbor Heart & Lung Program",
        "Cardiac and pulmonary rehab",
        "https://harborheartlung.example",
        None,
    ),
]

CONTACTS = [
    # key, organization, name, email, phone, job title, status
    (
        "dana",
        "lakeside",
        "Dana Whitfield",
        "dana.whitfield@lakesidecardiac.example",
        "555-0142",
        "Program director",
        "customer",
    ),
    (
        "marcus",
        "lakeside",
        "Marcus Lee",
        "marcus.lee@lakesidecardiac.example",
        "555-0143",
        "Clinical manager",
        "customer",
    ),
    (
        "sofia",
        "lakeside",
        "Sofia Alvarez",
        "sofia.alvarez@lakesidecardiac.example",
        None,
        "Exercise physiologist",
        "qualified",
    ),
    (
        "elena",
        "northgate",
        "Elena Ruiz",
        "elena.ruiz@northgatepulmonary.example",
        "555-0178",
        "Program director",
        "qualified",
    ),
    (
        "tom",
        "northgate",
        "Tom Becker",
        "tom.becker@northgatepulmonary.example",
        "555-0179",
        "Operations lead",
        "customer",
    ),
    (
        "aisha",
        "northgate",
        "Aisha Rahman",
        "aisha.rahman@northgatepulmonary.example",
        None,
        "Respiratory therapist",
        "lead",
    ),
    (
        "grace",
        "thrive",
        "Grace Okafor",
        "grace.okafor@thriveafter.example",
        "555-0110",
        "Program director",
        "customer",
    ),
    (
        "jonah",
        "thrive",
        "Jonah Pierce",
        "jonah.pierce@thriveafter.example",
        None,
        "Exercise physiologist",
        "lead",
    ),
    (
        "helen",
        "steady",
        "Helen Park",
        "helen.park@steadysteps.example",
        "555-0191",
        "Program coordinator",
        "lead",
    ),
    (
        "maya",
        "riverbend",
        "Maya Ortiz",
        "maya.ortiz@riverbendwellness.example",
        "555-0125",
        "Operations lead",
        "qualified",
    ),
    (
        "ben",
        "riverbend",
        "Ben Carter",
        "ben.carter@riverbendwellness.example",
        None,
        "Membership manager",
        "lead",
    ),
    (
        "priya",
        "harbor",
        "Priya Natarajan",
        "priya.natarajan@harborheartlung.example",
        "555-0164",
        "Clinical manager",
        "customer",
    ),
    (
        "owen",
        "harbor",
        "Owen Fletcher",
        "owen.fletcher@harborheartlung.example",
        None,
        "Exercise physiologist",
        "qualified",
    ),
    (
        "rachel",
        "harbor",
        "Rachel Kim",
        "rachel.kim@harborheartlung.example",
        "555-0166",
        "Operations lead",
        "lead",
    ),
    (
        "luis",
        "harbor",
        "Luis Moreno",
        "luis.moreno@harborheartlung.example",
        None,
        "Medical director",
        "lead",
    ),
]


def months_ago(today: date, months: int) -> date:
    """The same day of the month, a number of months back, clamped to the end of a shorter month."""
    year, month = today.year, today.month - months
    while month < 1:
        month += 12
        year -= 1
    return date(year, month, min(today.day, calendar.monthrange(year, month)[1]))


def _deals(today: date) -> list[tuple]:
    days = lambda n: today + timedelta(days=n)
    this_month = today - timedelta(days=min(2, today.day - 1))
    return [
        # key, organization, contact, name, stage, value, probability, close date, lost at
        (
            "wellness",
            "riverbend",
            "maya",
            "Member wellness platform",
            "intro_call",
            18000,
            5,
            days(110),
            None,
        ),
        (
            "attendance",
            "riverbend",
            "ben",
            "Class attendance tracking",
            "follow_up_intro_call",
            24000,
            10,
            days(78),
            None,
        ),
        (
            "pulmonary",
            "northgate",
            "elena",
            "Pulmonary rehab rollout",
            "demo",
            62000,
            20,
            days(-21),
            None,
        ),
        (
            "survivorship",
            "thrive",
            "grace",
            "Survivorship program pilot",
            "pilot_planning_pricing",
            45000,
            45,
            days(57),
            None,
        ),
        (
            "outcomes",
            "harbor",
            "owen",
            "Outcomes reporting pilot",
            "pilot_results",
            96000,
            60,
            days(-7),
            None,
        ),
        (
            "expansion",
            "lakeside",
            "dana",
            "Multi-site expansion",
            "procurement_contracting",
            150000,
            85,
            days(35),
            None,
        ),
        ("conversion", "northgate", "tom", "Pilot conversion", "won", 54000, 100, this_month, None),
        (
            "addon",
            "thrive",
            "grace",
            "Member app add-on",
            "won",
            12000,
            100,
            months_ago(today, 2),
            None,
        ),
        (
            "module",
            "harbor",
            "priya",
            "Pulmonary module",
            "won",
            38000,
            100,
            months_ago(today, 3),
            None,
        ),
        (
            "license",
            "lakeside",
            "marcus",
            "Core cardiac rehab license",
            "won",
            72000,
            100,
            months_ago(today, 5),
            None,
        ),
        (
            "bundle",
            "riverbend",
            "maya",
            "Corporate wellness bundle",
            "lost",
            30000,
            0,
            months_ago(today, 1),
            "pilot_results",
        ),
        (
            "scheduling",
            "riverbend",
            "ben",
            "Group class scheduling",
            "lost",
            10000,
            0,
            months_ago(today, 4),
            "follow_up_intro_call",
        ),
    ]


STAGE_CHANGES = [
    # deal, from, to, days ago (None: on the deal's close date)
    ("expansion", "pilot_results", "procurement_contracting", 10),
    ("expansion", "pilot_planning_pricing", "pilot_results", 40),
    ("outcomes", "pilot_planning_pricing", "pilot_results", 0),
    ("outcomes", "demo", "pilot_planning_pricing", 30),
    ("survivorship", "demo", "pilot_planning_pricing", 8),
    ("pulmonary", "follow_up_intro_call", "demo", 35),
    ("attendance", "intro_call", "follow_up_intro_call", 5),
    ("conversion", "procurement_contracting", "won", None),
    ("addon", "procurement_contracting", "won", None),
    ("license", "procurement_contracting", "won", None),
    ("bundle", "pilot_results", "lost", None),
    ("scheduling", "follow_up_intro_call", "lost", None),
]


ACTIVITIES = [
    # on ("deal" or "contact", key), type, description, days ago (or "hours", n), follow-up in days (from today), done
    # Four overdue follow-ups
    (
        ("deal", "outcomes"),
        "call",
        "Walk through pilot results with the clinical team",
        12,
        -9,
        False,
    ),
    (("deal", "pulmonary"), "email", "Offer new demo dates after the cancellation", 10, -6, False),
    (
        ("contact", "helen"),
        "note",
        "Check whether the board approved next year's budget",
        14,
        -3,
        False,
    ),
    (("deal", "expansion"), "call", "Confirm the purchase order number", 4, -2, False),
    # Three due in the next week, today included
    (("deal", "survivorship"), "email", "Send the two pricing options for the pilot", 1, 0, False),
    (("deal", "wellness"), "call", "Second intro call with the operations lead", 3, 4, False),
    (("deal", "expansion"), "email", "Chase contract redlines from their legal team", 2, 6, False),
    # Two done
    (("deal", "attendance"), "call", "Book the follow-up intro call", 9, -5, True),
    (("contact", "jonah"), "email", "Send the case study on survivorship outcomes", 20, -15, True),
    # No follow-up
    (
        ("deal", "expansion"),
        "call",
        "Call with Dana Whitfield about rollout timing",
        ("hours", 5),
        None,
        False,
    ),
    (("deal", "survivorship"), "email", "Sent pilot proposal and success measures", 1, None, False),
    (("contact", "helen"), "note", "Program runs 3 sites, 40 classes a week", 3, None, False),
    (
        ("contact", "aisha"),
        "note",
        "Met at the state pulmonary rehab conference. Interested in remote monitoring.",
        25,
        None,
        False,
    ),
    (
        ("contact", "rachel"),
        "call",
        "Intro call. Wants to see attendance reports by site.",
        18,
        None,
        False,
    ),
    (
        ("deal", "conversion"),
        "email",
        "Sent the signed order form and onboarding dates",
        3,
        None,
        False,
    ),
    (("deal", "license"), "note", "Kickoff done. Two of three sites live.", 150, None, False),
    (
        ("contact", "luis"),
        "call",
        "Asked about data export for their research team",
        30,
        None,
        False,
    ),
    (
        ("deal", "module"),
        "note",
        "Renewal comes up next year. Priya wants usage reports first.",
        80,
        None,
        False,
    ),
]


def load_sample(conn: Connection, today: date) -> None:
    """Load the sample data, as if on the given day."""
    now = clock.now()
    if now.date() != today:
        now = datetime.combine(today, time(12, 0))
    at = lambda day, hour=10, minute=0: datetime.combine(day, time(hour, minute))

    org_ids: dict[str, int] = {}
    for key, name, industry, website, notes in ORGANIZATIONS:
        org_ids[key] = insert_row(
            conn,
            organizations,
            name=name,
            industry=industry,
            website=website,
            notes=notes,
            created_at=now,
            updated_at=now,
        )

    contact_ids: dict[str, int] = {}
    for key, org, name, email, phone, job_title, status in CONTACTS:
        contact_ids[key] = insert_row(
            conn,
            contacts,
            organization_id=org_ids[org],
            name=name,
            email=email,
            phone=phone,
            job_title=job_title,
            status=status,
            created_at=now,
            updated_at=now,
        )

    deal_ids: dict[str, int] = {}
    deal_contacts: dict[str, int] = {}
    close_dates: dict[str, date] = {}
    positions: dict[str, int] = {}
    for key, org, contact, name, stage, value, probability, close_date, lost_at in _deals(today):
        position = positions.get(stage, 0)
        positions[stage] = position + 1
        deal_ids[key] = insert_row(
            conn,
            deals,
            organization_id=org_ids[org],
            contact_id=contact_ids[contact],
            name=name,
            stage=stage,
            value=value,
            probability=probability,
            close_date=close_date,
            position=position,
            lost_at_stage=lost_at,
            created_at=now,
            updated_at=now,
        )
        deal_contacts[key] = contact_ids[contact]
        close_dates[key] = close_date

    rows: list[dict[str, Any]] = []
    for deal, from_stage, to_stage, days_ago in STAGE_CHANGES:
        if days_ago is None:
            occurred = at(close_dates[deal], 9, 30)
        elif days_ago == 0:
            occurred = now - timedelta(hours=2)
        else:
            occurred = at(today - timedelta(days=days_ago), 15, 10)
        rows.append(
            {
                "type": "stage_change",
                "description": f"Moved from {stage_name(from_stage)} to {stage_name(to_stage)}",
                "occurred_at": occurred,
                "contact_id": deal_contacts[deal],
                "deal_id": deal_ids[deal],
                "follow_up_date": None,
                "done": False,
                "from_stage": from_stage,
                "to_stage": to_stage,
            }
        )
    for (on, key), activity_type, description, when, follow_up, done in ACTIVITIES:
        if isinstance(when, tuple):
            occurred = now - timedelta(hours=when[1])
        else:
            occurred = at(today - timedelta(days=when), 11, 0)
        rows.append(
            {
                "type": activity_type,
                "description": description,
                "occurred_at": occurred,
                "contact_id": deal_contacts[key] if on == "deal" else contact_ids[key],
                "deal_id": deal_ids[key] if on == "deal" else None,
                "follow_up_date": None if follow_up is None else today + timedelta(days=follow_up),
                "done": done,
                "from_stage": None,
                "to_stage": None,
            }
        )
    rows.sort(key=lambda row: row["occurred_at"])
    for row in rows:
        conn.execute(insert(activities).values(**row, created_at=now, updated_at=now))


def delete_all(conn: Connection) -> None:
    """Delete every CRM row, in an order the foreign keys allow."""
    conn.execute(delete(activities))
    conn.execute(delete(deals))
    conn.execute(delete(contacts))
    conn.execute(delete(organizations))
