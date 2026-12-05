"""Every endpoint in the spec's API table answers with the right status."""

import pytest


@pytest.fixture
def records(client):
    org = client.post(
        "/api/organizations", json={"name": "Lakeside", "industry": "Cardiac rehab"}
    ).json()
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
            "close_date": "2026-09-01",
            "stage": "demo",
        },
    ).json()
    closed = client.post(
        "/api/deals",
        json={
            "name": "Old",
            "organization_id": org["id"],
            "contact_id": contact["id"],
            "value": 5000,
            "stage": "won",
        },
    ).json()
    activity = client.post(
        "/api/activities",
        json={
            "type": "call",
            "description": "Intro",
            "occurred_at": "2026-06-01T10:00",
            "deal_id": deal["id"],
        },
    ).json()
    return {"org": org, "contact": contact, "deal": deal, "closed": closed, "activity": activity}


def test_stages_and_dashboard(client):
    assert client.get("/api/stages").status_code == 200
    response = client.get("/api/dashboard")
    assert response.status_code == 200
    assert set(response.json()) == {"today", "figures", "months", "funnel", "follow_ups", "recent"}


def test_adding_returns_201_with_the_record(records):
    assert records["org"]["name"] == "Lakeside"
    assert records["contact"]["status"] == "lead"
    assert records["deal"]["stage"] == "demo" and records["deal"]["probability"] == 20
    assert records["activity"]["contact_id"] == records["contact"]["id"]


def test_lists_include_linked_names_and_counts(client, records):
    [org] = client.get("/api/organizations").json()
    assert (org["contact_count"], org["open_deal_count"], org["open_pipeline"]) == (1, 1, 40000)
    [contact] = client.get("/api/contacts").json()
    assert contact["organization_name"] == "Lakeside"
    listed = {d["name"]: d for d in client.get("/api/deals").json()}
    assert listed["Pilot"]["organization_name"] == "Lakeside"
    assert listed["Pilot"]["contact_name"] == "Ana"
    assert listed["Pilot"]["close_date"] == "2026-09-01"


def test_getting_one_includes_its_linked_records(client, records):
    org = client.get(f"/api/organizations/{records['org']['id']}").json()
    assert [c["name"] for c in org["contacts"]] == ["Ana"]
    assert {d["name"] for d in org["deals"]} == {"Pilot", "Old"}
    contact = client.get(f"/api/contacts/{records['contact']['id']}").json()
    assert contact["organization_name"] == "Lakeside"
    assert {d["name"] for d in contact["deals"]} == {"Pilot", "Old"}
    deal = client.get(f"/api/deals/{records['deal']['id']}").json()
    assert (deal["organization_name"], deal["contact_name"]) == ("Lakeside", "Ana")


def test_editing(client, records):
    assert (
        client.patch(
            f"/api/organizations/{records['org']['id']}", json={"name": "Lakeside Rehab"}
        ).json()["name"]
        == "Lakeside Rehab"
    )
    assert (
        client.patch(
            f"/api/contacts/{records['contact']['id']}", json={"status": "qualified"}
        ).json()["status"]
        == "qualified"
    )
    assert (
        client.patch(f"/api/deals/{records['deal']['id']}", json={"value": 45000}).json()["value"]
        == 45000
    )
    assert (
        client.patch(f"/api/activities/{records['activity']['id']}", json={"done": True}).json()[
            "done"
        ]
        is True
    )


def test_timelines(client, records):
    by_deal = client.get(f"/api/activities?deal_id={records['deal']['id']}").json()
    by_contact = client.get(f"/api/activities?contact_id={records['contact']['id']}").json()
    assert [a["id"] for a in by_deal] == [records["activity"]["id"]]
    assert records["activity"]["id"] in [a["id"] for a in by_contact]
    assert by_contact[0]["deal_name"] in ("Pilot", None)


def test_move_returns_the_deal_with_its_new_stage_probability_and_position(client, records):
    response = client.post(
        f"/api/deals/{records['deal']['id']}/move", json={"stage": "pilot_results", "index": 0}
    )
    assert response.status_code == 200
    moved = response.json()
    assert (moved["stage"], moved["probability"], moved["position"]) == ("pilot_results", 60, 0)
    assert (
        client.post(
            f"/api/deals/{records['deal']['id']}/move", json={"stage": "nowhere"}
        ).status_code
        == 422
    )


def test_delete_previews_and_deletes(client, records):
    preview = client.get(f"/api/organizations/{records['org']['id']}/delete-preview").json()
    assert preview["deletes"] == {"deals": 2, "activities": 1}
    assert client.get(f"/api/contacts/{records['contact']['id']}/delete-preview").status_code == 200
    assert (
        client.get(f"/api/deals/{records['deal']['id']}/delete-preview").json()["deletes"][
            "activities"
        ]
        == 1
    )
    assert (
        client.get(f"/api/activities?deal_id={records['closed']['id']}").json() == []
    )  # added straight into Won: nothing logged

    client.post(f"/api/deals/{records['deal']['id']}/move", json={"stage": "won", "index": 0})
    stage_change = next(
        a
        for a in client.get(f"/api/activities?deal_id={records['deal']['id']}").json()
        if a["type"] == "stage_change"
    )
    assert client.delete(f"/api/activities/{stage_change['id']}").status_code == 409
    assert (
        client.patch(f"/api/activities/{stage_change['id']}", json={"type": "note"}).status_code
        == 409
    )
    assert client.delete(f"/api/activities/{records['activity']['id']}").status_code == 200
    assert client.delete(f"/api/deals/{records['closed']['id']}").status_code == 200
    assert client.delete(f"/api/contacts/{records['contact']['id']}").status_code == 200
    assert client.delete(f"/api/organizations/{records['org']['id']}").status_code == 200
    assert client.get("/api/organizations").json() == []


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("get", "/api/organizations/999"),
        ("patch", "/api/organizations/999"),
        ("delete", "/api/organizations/999"),
        ("get", "/api/organizations/999/delete-preview"),
        ("get", "/api/contacts/999"),
        ("patch", "/api/contacts/999"),
        ("delete", "/api/contacts/999"),
        ("get", "/api/contacts/999/delete-preview"),
        ("get", "/api/deals/999"),
        ("patch", "/api/deals/999"),
        ("delete", "/api/deals/999"),
        ("get", "/api/deals/999/delete-preview"),
        ("post", "/api/deals/999/move"),
        ("patch", "/api/activities/999"),
        ("delete", "/api/activities/999"),
    ],
)
def test_a_record_that_doesnt_exist_is_404(client, method, path):
    kwargs = (
        {"json": {"stage": "demo", "index": 0, "name": "x"}} if method in ("patch", "post") else {}
    )
    response = getattr(client, method)(path, **kwargs)
    assert response.status_code == 404
    assert response.json()["detail"].endswith("not found")
