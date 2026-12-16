"""Field checks through the API: a 422 with a message for each field."""

import pytest

from accountable.crm import deletes
from accountable.db import transaction
from conftest import BY


def errors(response):
    assert response.status_code == 422, response.text
    return response.json()["errors"]


@pytest.fixture
def org(client):
    return client.post("/api/organizations", json={"name": "Lakeside"}).json()


@pytest.fixture
def contact(client, org):
    return client.post(
        "/api/contacts",
        json={"name": "Ana", "email": "ana@example.org", "organization_id": org["id"]},
    ).json()


def deal_body(contact, **fields):
    return {
        "name": "Pilot",
        "organization_id": contact["organization_id"],
        "contact_id": contact["id"],
        "value": 1000,
        "close_date": "2026-09-01",
        **fields,
    }


def test_organization_required_fields(client):
    assert errors(client.post("/api/organizations", json={})) == {"name": "Enter a name"}
    assert errors(client.post("/api/organizations", json={"name": "   "})) == {
        "name": "Enter a name"
    }


def test_contact_required_fields(client):
    assert errors(client.post("/api/contacts", json={})) == {
        "name": "Enter a name",
        "email": "Enter an email address",
        "organization_id": "Choose an organization",
    }


def test_deal_required_fields(client):
    assert errors(client.post("/api/deals", json={})) == {
        "name": "Enter a name",
        "organization_id": "Choose an organization",
        "contact_id": "Choose a main contact",
        "value": "Enter a value",
        "close_date": "Choose a close date",
    }


def test_activity_required_fields(client, contact):
    assert errors(client.post("/api/activities", json={"contact_id": contact["id"]})) == {
        "type": "Choose a type",
        "description": "Enter a description",
        "occurred_at": "Enter the date and time",
    }
    body = {"type": "note", "description": "Hello", "occurred_at": "2026-06-01T10:00"}
    assert errors(client.post("/api/activities", json=body)) == {
        "contact_id": "Choose a contact or a deal"
    }
    assert errors(
        client.post(
            "/api/activities", json={**body, "type": "stage_change", "contact_id": contact["id"]}
        )
    ) == {"type": "Choose a type"}


@pytest.mark.parametrize(
    ("field", "limit"),
    [("name", 200), ("industry", 100), ("notes", 5000)],
)
def test_too_long_organization_text_is_refused(client, field, limit):
    body = {"name": "Fine", field: "x" * (limit + 1)}
    assert errors(client.post("/api/organizations", json=body)) == {
        field: f"Use {limit:,} characters or fewer"
    }
    body[field] = "x" * limit
    assert client.post("/api/organizations", json=body).status_code == 201


def test_too_long_contact_text_is_refused(client, org):
    body = {"name": "Ana", "email": "ana@example.org", "organization_id": org["id"]}
    assert errors(client.post("/api/contacts", json={**body, "phone": "1" * 51})) == {
        "phone": "Use 50 characters or fewer"
    }
    assert errors(client.post("/api/contacts", json={**body, "job_title": "x" * 101})) == {
        "job_title": "Use 100 characters or fewer"
    }


def test_too_long_description_is_refused(client, contact):
    body = {
        "type": "note",
        "description": "x" * 5001,
        "occurred_at": "2026-06-01T10:00",
        "contact_id": contact["id"],
    }
    assert errors(client.post("/api/activities", json=body)) == {
        "description": "Use 5,000 characters or fewer"
    }


@pytest.mark.parametrize("email", ["ana", "ana@", "@example.org", "ana example@example.org"])
def test_a_bad_email_is_refused(client, org, email):
    body = {"name": "Ana", "email": email, "organization_id": org["id"]}
    assert errors(client.post("/api/contacts", json=body)) == {
        "email": "Enter a valid email address"
    }


def test_a_website_gets_https_when_its_missing(client):
    assert client.post(
        "/api/organizations", json={"name": "A", "website": "lakeside.example"}
    ).json()["website"] == ("https://lakeside.example")
    assert client.post(
        "/api/organizations", json={"name": "B", "website": "http://b.example/x"}
    ).json()["website"] == ("http://b.example/x")
    assert (
        client.post("/api/organizations", json={"name": "C", "website": ""}).json()["website"]
        is None
    )
    assert errors(
        client.post("/api/organizations", json={"name": "D", "website": "not a site"})
    ) == {"website": "Enter a valid web address"}


def website(length: int) -> str:
    """A web address with no https://, this many characters long."""
    return "lakeside.example/" + "x" * (length - len("lakeside.example/"))


def test_a_websites_limit_counts_the_https_it_gets(client):
    """The column holds 500 characters, and https:// adds 8."""
    saved = client.post("/api/organizations", json={"name": "A", "website": website(492)})
    assert len(saved.json()["website"]) == 500
    assert errors(
        client.post("/api/organizations", json={"name": "B", "website": website(495)})
    ) == {"website": "Use 500 characters or fewer"}


@pytest.mark.parametrize(
    ("value", "ok"), [(-1, False), (0, True), (100_000_000, True), (100_000_001, False)]
)
def test_value_limits(client, contact, value, ok):
    response = client.post("/api/deals", json=deal_body(contact, value=value))
    if ok:
        assert response.status_code == 201
    else:
        assert errors(response) == {"value": "Enter a value from $0 to $100,000,000 USD"}


def test_value_must_be_whole_dollars(client, contact):
    assert errors(client.post("/api/deals", json=deal_body(contact, value=10.5))) == {
        "value": "Enter a whole number of dollars"
    }


@pytest.mark.parametrize(("probability", "ok"), [(-1, False), (0, True), (100, True), (101, False)])
def test_probability_limits(client, contact, probability, ok):
    response = client.post("/api/deals", json=deal_body(contact, probability=probability))
    if ok:
        assert response.status_code == 201
    else:
        assert errors(response) == {"probability": "Enter a probability from 0 to 100"}


def test_an_unknown_stage_is_refused(client, contact):
    assert errors(client.post("/api/deals", json=deal_body(contact, stage="maybe"))) == {
        "stage": "Choose a stage"
    }


def test_a_main_contact_from_another_organization_is_refused_on_create_and_edit(client, contact):
    other_org = client.post("/api/organizations", json={"name": "Elsewhere"}).json()
    stranger = client.post(
        "/api/contacts",
        json={"name": "Sam", "email": "sam@example.org", "organization_id": other_org["id"]},
    ).json()
    mismatch = {"contact_id": "Choose a contact from this organization"}
    assert (
        errors(client.post("/api/deals", json=deal_body(contact, contact_id=stranger["id"])))
        == mismatch
    )

    deal = client.post("/api/deals", json=deal_body(contact)).json()
    assert (
        errors(client.patch(f"/api/deals/{deal['id']}", json={"contact_id": stranger["id"]}))
        == mismatch
    )
    assert (
        errors(client.patch(f"/api/deals/{deal['id']}", json={"organization_id": other_org["id"]}))
        == mismatch
    )
    # Both together is fine.
    response = client.patch(
        f"/api/deals/{deal['id']}",
        json={"organization_id": other_org["id"], "contact_id": stranger["id"]},
    )
    assert response.status_code == 200


def test_a_contact_who_moves_organization_stays_main_contact_and_the_deal_can_still_be_edited(
    client, contact
):
    deal = client.post("/api/deals", json=deal_body(contact)).json()
    other_org = client.post("/api/organizations", json={"name": "Elsewhere"}).json()
    client.patch(f"/api/contacts/{contact['id']}", json={"organization_id": other_org["id"]})
    response = client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed"})
    assert response.status_code == 200
    assert response.json()["contact_id"] == contact["id"]
    assert response.json()["contact_organization_name"] == "Elsewhere"


def test_links_to_records_that_dont_exist_are_refused(client, contact):
    assert errors(
        client.post(
            "/api/contacts", json={"name": "A", "email": "a@example.org", "organization_id": 999}
        )
    ) == {"organization_id": "Choose an organization"}
    assert errors(client.post("/api/deals", json=deal_body(contact, contact_id=999))) == {
        "contact_id": "Choose a main contact"
    }


def test_records_left_unlinked_by_a_delete_can_be_read_but_not_saved_until_linked_again(
    client, contact, org
):
    deal = client.post("/api/deals", json=deal_body(contact)).json()
    with transaction() as conn:
        deletes.delete(conn, "contact", contact["id"], by=BY)
    unlinked_deal = client.get(f"/api/deals/{deal['id']}")
    assert unlinked_deal.status_code == 200 and unlinked_deal.json()["contact_id"] is None
    assert errors(client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed"})) == {
        "contact_id": "Choose a main contact"
    }
    new_contact = client.post(
        "/api/contacts",
        json={"name": "Bo", "email": "bo@example.org", "organization_id": org["id"]},
    ).json()
    assert (
        client.patch(f"/api/deals/{deal['id']}", json={"contact_id": new_contact["id"]}).status_code
        == 200
    )

    with transaction() as conn:
        deletes.delete(conn, "organization", org["id"], by=BY)
    unlinked_contact = client.get(f"/api/contacts/{new_contact['id']}")
    assert (
        unlinked_contact.status_code == 200 and unlinked_contact.json()["organization_id"] is None
    )
    assert errors(client.patch(f"/api/contacts/{new_contact['id']}", json={"name": "Bo B"})) == {
        "organization_id": "Choose an organization"
    }


def test_fastapis_own_validation_errors_have_the_same_shape(client):
    response = client.post(
        "/api/organizations", content="[1, 2]", headers={"Content-Type": "application/json"}
    )
    assert response.status_code == 422
    assert set(response.json()) == {"errors"}
    response = client.get("/api/activities?deal_id=abc")
    assert response.status_code == 422
    assert response.json() == {"errors": {"deal_id": "Enter a whole number"}}
