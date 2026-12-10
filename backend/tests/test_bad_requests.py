"""Requests the frontend never sends, which still get a clear 404 or 422 rather than a 500."""

import threading
import time

import pytest

from accountable import db
from accountable.crm import deals as deal_records
from accountable.crm import stages
from conftest import BY

TOO_BIG = 10**20  # More than SQLite can store in an id.
JUST_TOO_BIG = 2**31  # One more than a Postgres Integer holds.


@pytest.fixture
def records(client):
    org = client.post("/api/organizations", json={"name": "Lakeside"}).json()
    contact = client.post(
        "/api/contacts",
        json={"name": "Ana", "email": "ana@example.org", "organization_id": org["id"]},
    ).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Pilot",
            "organization_id": org["id"],
            "contact_id": contact["id"],
            "value": 40000,
            "close_date": "2027-03-01",
            "stage": "demo",
            "probability": 45,
        },
    ).json()
    return {"org": org, "contact": contact, "deal": deal}


@pytest.mark.parametrize(
    "path",
    [
        "/api/deals/{n}",
        "/api/contacts/{n}",
        "/api/organizations/{n}",
        "/api/deals/{n}/delete-preview",
    ],
)
@pytest.mark.parametrize("n", [TOO_BIG, JUST_TOO_BIG, 0, -1])
def test_an_id_no_record_could_have_is_not_found(client, path, n):
    response = client.get(path.format(n=n))
    assert response.status_code == 404


@pytest.mark.parametrize("too_big", [TOO_BIG, JUST_TOO_BIG])
def test_too_big_ids_in_a_request_are_field_errors(client, records, too_big):
    deal = {
        "name": "X",
        "contact_id": records["contact"]["id"],
        "value": 1,
        "close_date": "2027-01-01",
    }
    response = client.post("/api/deals", json={**deal, "organization_id": too_big})
    assert response.status_code == 422
    assert response.json()["errors"] == {"organization_id": "Choose an organization"}

    activity = {"type": "note", "description": "Hi", "occurred_at": "2026-12-01T10:00"}
    assert client.post("/api/activities", json={**activity, "deal_id": too_big}).json()[
        "errors"
    ] == {"deal_id": "Choose a deal"}
    assert client.post("/api/activities", json={**activity, "contact_id": too_big}).json()[
        "errors"
    ] == {"contact_id": "Choose a contact"}

    response = client.get(f"/api/activities?deal_id={too_big}")
    assert response.status_code == 422
    assert response.json()["errors"] == {"deal_id": "No record has this id"}


@pytest.mark.parametrize("stage", [["won"], {"a": 1}, 5, "", None, "nowhere"])
def test_an_edit_must_name_a_real_stage(client, records, stage):
    deal = records["deal"]
    response = client.patch(f"/api/deals/{deal['id']}", json={"stage": stage})
    assert response.status_code == 422
    assert response.json()["errors"] == {"stage": "Choose a stage"}
    after = client.get(f"/api/deals/{deal['id']}").json()
    assert (after["stage"], after["probability"]) == ("demo", 45)


def test_a_new_deal_with_no_stage_still_starts_at_intro_call(client, records):
    response = client.post(
        "/api/deals",
        json={
            "name": "New",
            "organization_id": records["org"]["id"],
            "contact_id": records["contact"]["id"],
            "value": 1,
            "close_date": "2027-01-01",
            "stage": "",
        },
    )
    assert response.status_code == 201
    assert response.json()["stage"] == "intro_call"


@pytest.mark.parametrize("value", ["--5", "-", "5-", "1.5.2", "٣"])
def test_a_malformed_number_gets_the_usual_message(client, records, value):
    response = client.post(
        "/api/deals",
        json={
            "name": "X",
            "organization_id": records["org"]["id"],
            "contact_id": records["contact"]["id"],
            "value": value,
            "close_date": "2027-01-01",
        },
    )
    assert response.status_code == 422
    assert response.json()["errors"]["value"] == "Enter a whole number of dollars"


def test_api_refuses_other_host_names(client):
    assert client.get("/api/stages").status_code == 200
    assert client.get("/api/stages", headers={"host": "127.0.0.1:8000"}).status_code == 200
    assert client.get("/api/stages", headers={"host": "evil.example"}).status_code == 400


def test_moves_at_the_same_time_each_take_effect(engine, make, monkeypatch):
    # Each move reads its column, waits a moment, then writes. Without the lock, a move could
    # renumber the column from rows read before another move saved, and undo that move.
    read_column = deal_records.column_ids

    def slow_column_ids(*args, **kwargs):
        ids = read_column(*args, **kwargs)
        time.sleep(0.02)
        return ids

    monkeypatch.setattr(deal_records, "column_ids", slow_column_ids)
    contact = make.contact(make.org())
    ids = [make.deal(contact, stage="demo")["id"] for _ in range(8)]  # Each new deal goes on top.
    make.conn.commit()
    movers = ids[:4]  # The four at the bottom of the column.
    errors = []

    def move(deal_id):
        try:
            with db.transaction() as conn:
                deal_records.move(conn, deal_id, {"stage": "demo", "index": 0}, by=BY)
        except Exception as error:  # noqa: BLE001
            errors.append(error)

    threads = [threading.Thread(target=move, args=(deal_id,)) for deal_id in movers]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()

    assert errors == []
    with db.transaction() as conn:
        column = read_column(conn, "demo")
        positions = sorted(
            deal["position"] for deal in deal_records.list_all(conn) if deal["stage"] == "demo"
        )
    assert set(column[:4]) == set(movers)
    assert positions == list(range(8))


def test_every_stage_key_is_text():
    assert not stages.is_stage(["won"])
    assert stages.is_stage("won")
