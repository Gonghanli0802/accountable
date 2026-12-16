"""Who added each record and who last changed it, through the API, as two teammates (Nina and Sam)."""

import pytest
from fastapi.testclient import TestClient

from accountable import cli
from accountable.app import create_app, local_mode
from accountable.auth.people import Person
from accountable.auth.tokens import LocalTokens
from accountable.config import local_key_path
from conftest import NINA, SAM


@pytest.fixture
def world(client):
    """An organization, a contact and a deal Nina added, with a note on the deal."""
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
        },
    ).json()
    note = client.post(
        "/api/activities",
        json={
            "type": "note",
            "description": "Kickoff",
            "occurred_at": "2026-06-01T09:00",
            "deal_id": deal["id"],
        },
    ).json()
    return {"org": org, "contact": contact, "deal": deal, "note": note}


def who(record: dict) -> tuple:
    return (record["added_by"], record["changed_by"])


def timeline(client, deal_id: int) -> list[dict]:
    return client.get(f"/api/activities?deal_id={deal_id}").json()


def test_nobody_has_changed_a_record_until_its_changed(world):
    for name in ("org", "contact", "deal", "note"):
        assert who(world[name]) == ("Nina Hart", None), name


@pytest.mark.parametrize(
    ("kind", "path", "change"),
    [
        ("org", "/api/organizations/{id}", {"industry": "Cardiac rehab"}),
        ("contact", "/api/contacts/{id}", {"job_title": "Director"}),
        ("deal", "/api/deals/{id}", {"value": 45000}),
        ("note", "/api/activities/{id}", {"done": True}),
    ],
)
def test_an_edit_makes_its_author_the_last_changer(client, as_sam, world, kind, path, change):
    edited = client.patch(path.format(id=world[kind]["id"]), json=change, headers=as_sam).json()
    assert who(edited) == ("Nina Hart", "Sam Okoro")


def test_the_record_pages_and_timelines_show_who(client, as_sam, world):
    client.patch(f"/api/organizations/{world['org']['id']}", json={"notes": "x"}, headers=as_sam)
    assert who(client.get(f"/api/organizations/{world['org']['id']}").json()) == (
        "Nina Hart",
        "Sam Okoro",
    )
    assert who(client.get(f"/api/contacts/{world['contact']['id']}").json()) == ("Nina Hart", None)
    assert who(client.get(f"/api/deals/{world['deal']['id']}").json()) == ("Nina Hart", None)
    [deal] = [d for d in client.get("/api/deals").json() if d["id"] == world["deal"]["id"]]
    assert who(deal) == ("Nina Hart", None)
    assert who(timeline(client, world["deal"]["id"])[0]) == ("Nina Hart", None)
    recent = client.get("/api/dashboard").json()["recent"]
    assert who(recent[0]) == ("Nina Hart", None)


def test_a_stage_change_entry_is_added_by_whoever_moved_the_deal(client, as_sam, world):
    deal_id = world["deal"]["id"]
    moved = client.post(
        f"/api/deals/{deal_id}/move", json={"stage": "pilot_results", "index": 0}, headers=as_sam
    ).json()
    assert who(moved) == ("Nina Hart", "Sam Okoro")
    [entry] = [a for a in timeline(client, deal_id) if a["type"] == "stage_change"]
    assert who(entry) == ("Sam Okoro", None)

    client.patch(f"/api/deals/{deal_id}", json={"stage": "procurement_contracting"})
    entries = [a for a in timeline(client, deal_id) if a["type"] == "stage_change"]
    assert [e["added_by"] for e in entries] == ["Nina Hart", "Sam Okoro"]


def test_won_makes_the_mover_the_contacts_last_changer(client, as_sam, world):
    client.post(
        f"/api/deals/{world['deal']['id']}/move", json={"stage": "won", "index": 0}, headers=as_sam
    )
    contact = client.get(f"/api/contacts/{world['contact']['id']}").json()
    assert contact["status"] == "customer"
    assert who(contact) == ("Nina Hart", "Sam Okoro")


def test_deleting_an_organization_makes_the_deleter_its_contacts_last_changer(
    client, as_sam, world
):
    client.delete(f"/api/organizations/{world['org']['id']}", headers=as_sam)
    contact = client.get(f"/api/contacts/{world['contact']['id']}").json()
    assert contact["organization_id"] is None
    assert who(contact) == ("Nina Hart", "Sam Okoro")


def test_deleting_a_contact_makes_the_deleter_its_deals_last_changer(client, as_sam, world):
    client.delete(f"/api/contacts/{world['contact']['id']}", headers=as_sam)
    deal = client.get(f"/api/deals/{world['deal']['id']}").json()
    assert deal["contact_id"] is None
    assert who(deal) == ("Nina Hart", "Sam Okoro")


def test_deleting_a_contact_makes_the_deleter_the_last_changer_of_the_deal_notes_it_was_on(
    client, as_sam, world
):
    assert world["note"]["contact_id"] == world["contact"]["id"]
    client.delete(f"/api/contacts/{world['contact']['id']}", headers=as_sam)
    [note] = timeline(client, world["deal"]["id"])
    assert note["contact_id"] is None
    assert who(note) == ("Nina Hart", "Sam Okoro")


def test_a_change_of_place_in_a_column_changes_neither_who_nor_when(client, as_sam, world):
    other = client.post(
        "/api/deals",
        json={
            "name": "Second",
            "organization_id": world["org"]["id"],
            "contact_id": world["contact"]["id"],
            "value": 1,
            "close_date": "2027-03-01",
            "stage": "demo",
        },
    ).json()
    before = client.get(f"/api/deals/{world['deal']['id']}").json()
    assert before["position"] == 1  # The second deal went on top.
    moved = client.post(
        f"/api/deals/{world['deal']['id']}/move", json={"stage": "demo", "index": 0}, headers=as_sam
    ).json()
    assert moved["position"] == 0
    assert who(moved) == ("Nina Hart", None)
    assert moved["updated_at"] == before["updated_at"]
    assert who(client.get(f"/api/deals/{other['id']}").json()) == ("Nina Hart", None)


def test_sample_records_have_no_one_who_added_them(db_path):
    cli.seed()
    token = LocalTokens(local_key_path()).sign(NINA)
    with TestClient(
        create_app(local_mode()),
        base_url="http://localhost",
        headers={"Authorization": f"Bearer {token}"},
    ) as client:
        org = client.get("/api/organizations").json()[0]
        assert who(client.get(f"/api/organizations/{org['id']}").json()) == (None, None)
        assert all(who(d) == (None, None) for d in client.get("/api/deals").json())
        assert all(who(a) == (None, None) for a in client.get("/api/dashboard").json()["recent"])

        edited = client.patch(f"/api/organizations/{org['id']}", json={"notes": "Called"}).json()
        assert who(edited) == (None, "Nina Hart")


def test_a_changed_display_name_shows_on_old_records_after_that_persons_next_request(
    client, as_sam, world
):
    sams_org = client.post("/api/organizations", json={"name": "Harbor"}, headers=as_sam).json()
    assert sams_org["added_by"] == "Sam Okoro"

    renamed = Person(id=SAM.id, email=SAM.email, display_name="Samuel Okoro")
    token = LocalTokens(local_key_path()).sign(
        renamed
    )  # As Supabase does after the dashboard edit.
    client.get("/api/me", headers={"Authorization": f"Bearer {token}"})

    assert client.get(f"/api/organizations/{sams_org['id']}").json()["added_by"] == "Samuel Okoro"
