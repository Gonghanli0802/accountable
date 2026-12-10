"""People's shown names and initials, and the people table saved from tokens (decision 20)."""

from datetime import datetime

import pytest
from sqlalchemy import event, select

from accountable import clock
from accountable.auth.people import Person, initials, people, save_person, shown_name


@pytest.mark.parametrize(
    ("display_name", "email", "shown"),
    [
        ("Nina Hart", "nina@example.com", "Nina Hart"),
        ("  Nina Hart ", "nina@example.com", "Nina Hart"),
        (None, "casey@example.com", "casey"),
        ("", "casey@example.com", "casey"),
        ("   ", "jordan.lee@example.com", "jordan.lee"),
    ],
)
def test_shown_names(display_name, email, shown):
    assert shown_name(display_name, email) == shown
    assert Person(id="x", email=email, display_name=display_name).name == shown


@pytest.mark.parametrize(
    ("name", "expected"),
    [
        ("Nina Hart", "NH"),
        ("Mary Ann de la Cruz", "MC"),
        ("jordan.lee", "JL"),
        ("casey", "C"),
        ("ana-maria_lopez", "AL"),
        ("", ""),
    ],
)
def test_initials(name, expected):
    assert initials(name) == expected


def rows(engine) -> list[dict]:
    with engine.connect() as connection:
        return [dict(row._mapping) for row in connection.execute(select(people))]


def count_writes(engine) -> list[str]:
    writes: list[str] = []

    @event.listens_for(engine, "before_cursor_execute")
    def note(_conn, _cursor, statement, *_args):
        if not statement.lstrip().upper().startswith("SELECT"):
            writes.append(statement)

    return writes


def test_save_person_adds_a_person(engine):
    with engine.begin() as conn:
        save_person(conn, Person(id="p1", email="ada@example.com", display_name="Ada"))
    assert rows(engine) == [
        {
            "id": "p1",
            "email": "ada@example.com",
            "display_name": "Ada",
            "created_at": datetime(2026, 6, 15, 10, 0),
            "updated_at": datetime(2026, 6, 15, 10, 0),
        }
    ]


def test_save_person_brings_a_changed_display_name_up_to_date(engine, monkeypatch):
    with engine.begin() as conn:
        save_person(conn, Person(id="p1", email="ada@example.com"))
    later = datetime(2026, 6, 16, 9, 0)
    monkeypatch.setattr(clock, "now", lambda: later)
    with engine.begin() as conn:
        save_person(conn, Person(id="p1", email="ada@example.org", display_name="Ada Byron"))
    [row] = rows(engine)
    assert (row["email"], row["display_name"]) == ("ada@example.org", "Ada Byron")
    assert row["created_at"] == datetime(2026, 6, 15, 10, 0)
    assert row["updated_at"] == later


def test_save_person_writes_nothing_when_nothing_changed(engine):
    ada = Person(id="p1", email="ada@example.com", display_name="Ada")
    with engine.begin() as conn:
        save_person(conn, ada)
    writes = count_writes(engine)
    with engine.begin() as conn:
        save_person(conn, ada)
    assert writes == []


def test_someone_no_longer_in_supabase_keeps_their_row(client, as_sam):
    """Nothing removes a person: their records still show their name."""
    client.get("/api/me", headers=as_sam)
    sam_org = client.post("/api/organizations", json={"name": "Lakeside"}, headers=as_sam).json()
    # Sam is removed in Supabase's dashboard, so they never sign in again. Nina carries on.
    client.get("/api/me")
    assert client.get(f"/api/organizations/{sam_org['id']}").json()["added_by"] == "Sam Okoro"
