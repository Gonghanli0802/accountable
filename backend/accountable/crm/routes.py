"""Every CRM endpoint. Each route checks the request, calls one function inside a transaction, and shapes the reply."""

from typing import Annotated, Any

from fastapi import APIRouter, Body, status

from accountable.crm import activities, contacts, dashboard, deals, deletes, organizations, stages
from accountable.db import transaction

router = APIRouter()

Payload = Annotated[dict[str, Any], Body()]


@router.get("/stages")
def list_stages() -> list[dict]:
    return stages.STAGES


@router.get("/dashboard")
def get_dashboard() -> dict:
    with transaction() as conn:
        return dashboard.dashboard(conn)


# ---------- organizations ----------


@router.get("/organizations")
def list_organizations() -> list[dict]:
    with transaction() as conn:
        return organizations.list_all(conn)


@router.post("/organizations", status_code=status.HTTP_201_CREATED)
def create_organization(payload: Payload) -> dict:
    with transaction() as conn:
        return organizations.create(conn, payload)


@router.get("/organizations/{organization_id}")
def get_organization(organization_id: int) -> dict:
    with transaction() as conn:
        return organizations.get(conn, organization_id)


@router.patch("/organizations/{organization_id}")
def update_organization(organization_id: int, payload: Payload) -> dict:
    with transaction() as conn:
        return organizations.update(conn, organization_id, payload)


@router.get("/organizations/{organization_id}/delete-preview")
def preview_organization_delete(organization_id: int) -> dict:
    with transaction() as conn:
        return deletes.preview(conn, "organization", organization_id)


@router.delete("/organizations/{organization_id}")
def delete_organization(organization_id: int) -> dict:
    with transaction() as conn:
        return deletes.delete(conn, "organization", organization_id)


# ---------- contacts ----------


@router.get("/contacts")
def list_contacts() -> list[dict]:
    with transaction() as conn:
        return contacts.list_all(conn)


@router.post("/contacts", status_code=status.HTTP_201_CREATED)
def create_contact(payload: Payload) -> dict:
    with transaction() as conn:
        return contacts.create(conn, payload)


@router.get("/contacts/{contact_id}")
def get_contact(contact_id: int) -> dict:
    with transaction() as conn:
        return contacts.get(conn, contact_id)


@router.patch("/contacts/{contact_id}")
def update_contact(contact_id: int, payload: Payload) -> dict:
    with transaction() as conn:
        return contacts.update(conn, contact_id, payload)


@router.get("/contacts/{contact_id}/delete-preview")
def preview_contact_delete(contact_id: int) -> dict:
    with transaction() as conn:
        return deletes.preview(conn, "contact", contact_id)


@router.delete("/contacts/{contact_id}")
def delete_contact(contact_id: int) -> dict:
    with transaction() as conn:
        return deletes.delete(conn, "contact", contact_id)


# ---------- deals ----------


@router.get("/deals")
def list_deals() -> list[dict]:
    with transaction() as conn:
        return deals.list_all(conn)


@router.post("/deals", status_code=status.HTTP_201_CREATED)
def create_deal(payload: Payload) -> dict:
    with transaction() as conn:
        return deals.create(conn, payload)


@router.get("/deals/{deal_id}")
def get_deal(deal_id: int) -> dict:
    with transaction() as conn:
        return deals.get(conn, deal_id)


@router.patch("/deals/{deal_id}")
def update_deal(deal_id: int, payload: Payload) -> dict:
    with transaction() as conn:
        return deals.update(conn, deal_id, payload)


@router.get("/deals/{deal_id}/delete-preview")
def preview_deal_delete(deal_id: int) -> dict:
    with transaction() as conn:
        return deletes.preview(conn, "deal", deal_id)


@router.delete("/deals/{deal_id}")
def delete_deal(deal_id: int) -> dict:
    with transaction() as conn:
        return deletes.delete(conn, "deal", deal_id)


@router.post("/deals/{deal_id}/move")
def move_deal(deal_id: int, payload: Payload) -> dict:
    with transaction() as conn:
        return deals.move(conn, deal_id, payload)


# ---------- activities ----------


@router.get("/activities")
def list_activities(contact_id: int | None = None, deal_id: int | None = None) -> list[dict]:
    with transaction() as conn:
        return activities.timeline(conn, contact_id=contact_id, deal_id=deal_id)


@router.post("/activities", status_code=status.HTTP_201_CREATED)
def create_activity(payload: Payload) -> dict:
    with transaction() as conn:
        return activities.create(conn, payload)


@router.patch("/activities/{activity_id}")
def update_activity(activity_id: int, payload: Payload) -> dict:
    with transaction() as conn:
        return activities.update(conn, activity_id, payload)


@router.delete("/activities/{activity_id}")
def delete_activity(activity_id: int) -> dict:
    with transaction() as conn:
        return deletes.delete(conn, "activity", activity_id)
