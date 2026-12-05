"""Shared fixtures: a new database file for each test, a fixed today, a test client and record builders."""

from datetime import date, datetime

import pytest
from fastapi.testclient import TestClient

from accountable import clock, db
from accountable.upgrade import upgrade

TODAY = date(2026, 6, 15)
NOW = datetime(2026, 6, 15, 10, 0, 0)


@pytest.fixture(autouse=True)
def fixed_clock(monkeypatch):
    monkeypatch.setattr(clock, "today", lambda: TODAY)
    monkeypatch.setattr(clock, "now", lambda: NOW)


@pytest.fixture
def db_path(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    yield path
    db.dispose_engine()


@pytest.fixture
def engine(db_path):
    upgrade()
    return db.get_engine()


@pytest.fixture
def conn(engine):
    """A connection in a transaction, committed at the end of the test."""
    with engine.begin() as connection:
        yield connection


@pytest.fixture
def client(db_path):
    """A test client over an empty, upgraded database (the file exists before start-up, so no sample data)."""
    upgrade()
    from accountable.main import app

    with TestClient(app, base_url="http://localhost") as test_client:
        yield test_client


# ---------- builders ----------
# Small helpers that add a record through the business functions, with sensible defaults.

from accountable.crm import activities as activity_records
from accountable.crm import contacts as contact_records
from accountable.crm import deals as deal_records
from accountable.crm import organizations as organization_records


class Builders:
    def __init__(self, conn):
        self.conn = conn
        self.count = 0

    def _n(self) -> int:
        self.count += 1
        return self.count

    def org(self, **fields) -> dict:
        return organization_records.create(
            self.conn, {"name": f"Organization {self._n()}", **fields}
        )

    def contact(self, org: dict | None = None, **fields) -> dict:
        org = org or self.org()
        n = self._n()
        return contact_records.create(
            self.conn,
            {
                "name": f"Contact {n}",
                "email": f"contact{n}@example.org",
                "organization_id": org["id"],
                **fields,
            },
        )

    def deal(self, contact: dict | None = None, **fields) -> dict:
        contact = contact or self.contact()
        return deal_records.create(
            self.conn,
            {
                "name": f"Deal {self._n()}",
                "organization_id": contact["organization_id"],
                "contact_id": contact["id"],
                "value": 10000,
                "close_date": "2026-09-30",
                **fields,
            },
        )

    def activity(self, *, deal: dict | None = None, contact: dict | None = None, **fields) -> dict:
        data = {
            "type": "note",
            "description": f"Activity {self._n()}",
            "occurred_at": "2026-06-01T09:00",
            **fields,
        }
        if deal:
            data["deal_id"] = deal["id"]
        if contact:
            data["contact_id"] = contact["id"]
        return activity_records.create(self.conn, data)


@pytest.fixture
def make(conn):
    return Builders(conn)
