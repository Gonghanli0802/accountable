"""Search: organizations, contacts and deals by part of their name (decision 22)."""

import pytest
from fastapi.testclient import TestClient

from accountable.crm import deletes
from accountable.crm import search as search_records
from accountable.crm.search import MAX_LENGTH, PER_KIND
from conftest import BY


def names(found: dict, kind: str) -> list[str]:
    return [result["name"] for result in found[kind]["results"]]


def find(conn, q: str) -> dict:
    return search_records.search(conn, q)


def test_finds_part_of_a_name_in_any_case(conn, make):
    make.org(name="Lakeside Cardiac Rehab")
    make.org(name="Harbor Heart & Lung Program")
    assert names(find(conn, "LAKE"), "organizations") == ["Lakeside Cardiac Rehab"]
    assert names(find(conn, "cardiac"), "organizations") == ["Lakeside Cardiac Rehab"]
    assert names(find(conn, "  heart  "), "organizations") == ["Harbor Heart & Lung Program"]


def test_accented_letters_ignore_case_but_still_count(conn, make):
    org = make.org(name="Clinic")
    make.contact(org, name="José Martín")
    assert names(find(conn, "JOSÉ"), "contacts") == ["José Martín"]
    assert names(find(conn, "MARTÍN"), "contacts") == ["José Martín"]
    assert names(find(conn, "jose"), "contacts") == []


def test_percent_and_underscore_are_ordinary_characters(conn, make):
    make.org(name="50% off program")
    make.org(name="5000 club")
    make.org(name="snake_case clinic")
    make.org(name="snakes and ladders")
    assert names(find(conn, "50%"), "organizations") == ["50% off program"]
    assert names(find(conn, "e_c"), "organizations") == ["snake_case clinic"]


def test_names_that_start_with_the_text_come_first_then_the_rest_each_a_to_z(conn, make):
    for name in ["Riverside Car Care", "carbon clinic", "Oscar's gym", "Car Wash Co", "Alcarazo"]:
        make.org(name=name)
    assert names(find(conn, "car"), "organizations") == [
        "Car Wash Co",
        "carbon clinic",
        "Alcarazo",
        "Oscar's gym",
        "Riverside Car Care",
    ]


def test_five_of_each_kind_with_the_right_totals(conn, make):
    org = make.org(name="Pilot Partners")
    for n in range(7):
        make.contact(org, name=f"Pilot contact {n}")
    found = find(conn, "pilot")
    assert found["organizations"]["total"] == 1
    assert found["contacts"]["total"] == 7
    assert len(found["contacts"]["results"]) == PER_KIND
    assert names(found, "contacts") == [f"Pilot contact {n}" for n in range(5)]
    assert found["deals"] == {"total": 0, "results": []}


def test_each_result_has_the_fields_for_its_line(conn, make):
    org = make.org(name="Lakeside", industry="Cardiac rehab")
    view = make.org(name="Lake View", industry=None)
    contact = make.contact(org, name="Lake Ana")
    deal = make.deal(contact, name="Lake pilot", stage="demo")
    # Deleting an organization leaves its contacts with none.
    gone = make.org(name="Gone")
    loner = make.contact(gone, name="Lake Loner")
    deletes.delete(conn, "organization", gone["id"], by=BY)

    found = find(conn, "lake")
    # A to Z: the space in "Lake View" comes before the "s" of "Lakeside".
    assert found["organizations"]["results"] == [
        {"id": view["id"], "name": "Lake View", "industry": None},
        {"id": org["id"], "name": "Lakeside", "industry": "Cardiac rehab"},
    ]
    assert found["contacts"]["results"] == [
        {"id": contact["id"], "name": "Lake Ana", "organization_name": "Lakeside"},
        {"id": loner["id"], "name": "Lake Loner", "organization_name": None},
    ]
    assert found["deals"]["results"] == [
        {"id": deal["id"], "name": "Lake pilot", "organization_name": "Lakeside", "stage": "demo"},
    ]


@pytest.mark.parametrize("q", ["", "   ", "a" * (MAX_LENGTH + 1)])
def test_empty_spaces_only_or_too_long_finds_nothing(conn, make, q):
    make.org(name="a" * MAX_LENGTH)
    assert find(conn, q) == {
        "organizations": {"total": 0, "results": []},
        "contacts": {"total": 0, "results": []},
        "deals": {"total": 0, "results": []},
    }


def test_text_as_long_as_a_name_can_be_still_searches(conn, make):
    make.org(name="a" * MAX_LENGTH)
    assert find(conn, "A" * MAX_LENGTH)["organizations"]["total"] == 1


def test_the_route_finds_what_a_teammate_just_added(client, as_sam):
    client.post("/api/organizations", json={"name": "Lakeside Cardiac Rehab"}, headers=as_sam)
    reply = client.get("/api/search", params={"q": "LAKE"})
    assert reply.status_code == 200
    assert reply.json()["organizations"]["results"][0]["name"] == "Lakeside Cardiac Rehab"
    assert client.get("/api/search").json()["deals"] == {"total": 0, "results": []}


def test_the_route_needs_a_token(app):
    with TestClient(app, base_url="http://localhost") as anonymous:
        reply = anonymous.get("/api/search", params={"q": "lake"})
    assert reply.status_code == 401
    assert reply.json() == {"errors": {"sign_in": "Sign in to continue"}}
