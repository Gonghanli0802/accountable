"""Every CRM endpoint. Each route checks the request, calls one function inside a transaction, and shapes the reply."""

from typing import Annotated, Any

from fastapi import APIRouter, Body, Depends, Path, Query, status
from pydantic import AfterValidator

from accountable.auth.routes import SignedIn, signed_in
from accountable.crm import (
    activities,
    contacts,
    dashboard,
    deals,
    deletes,
    organizations,
    search,
    stages,
)
from accountable.crm.schemas import (
    MAX_ID,
    ActivityOut,
    ContactDetail,
    ContactOut,
    DashboardOut,
    DealOut,
    DeletePreview,
    OrganizationDetail,
    OrganizationListItem,
    SearchOut,
    StageOut,
    problem,
)
from accountable.db import transaction
from accountable.errors import NotFound

# Every CRM route needs a signed-in person. Each write passes who made it.
router = APIRouter(dependencies=[Depends(signed_in)])

Payload = Annotated[dict[str, Any], Body()]


def _possible_id(value: int) -> int:
    """An id the database could never store names no record, so it's not found, like any other unknown id."""
    if not 1 <= value <= MAX_ID:
        raise NotFound()
    return value


def _possible_filter(value: int | None) -> int | None:
    if value is not None and not 1 <= value <= MAX_ID:
        raise problem("No record has this id")
    return value


RecordId = Annotated[int, Path(), AfterValidator(_possible_id)]
FilterId = Annotated[int | None, Query(), AfterValidator(_possible_filter)]


@router.get("/stages", response_model=list[StageOut])
def list_stages() -> list[dict]:
    return stages.STAGES


@router.get("/dashboard", response_model=DashboardOut)
def get_dashboard() -> dict:
    with transaction() as conn:
        return dashboard.dashboard(conn)


@router.get("/search", response_model=SearchOut)
def search_records(q: Annotated[str, Query()] = "") -> dict:
    with transaction() as conn:
        return search.search(conn, q)


# ---------- organizations ----------


@router.get("/organizations", response_model=list[OrganizationListItem])
def list_organizations() -> list[dict]:
    with transaction() as conn:
        return organizations.list_all(conn)


@router.post(
    "/organizations", status_code=status.HTTP_201_CREATED, response_model=OrganizationDetail
)
def create_organization(payload: Payload, person: SignedIn) -> dict:
    with transaction() as conn:
        return organizations.create(conn, payload, by=person.id)


@router.get("/organizations/{organization_id}", response_model=OrganizationDetail)
def get_organization(organization_id: RecordId) -> dict:
    with transaction() as conn:
        return organizations.get(conn, organization_id)


@router.patch("/organizations/{organization_id}", response_model=OrganizationDetail)
def update_organization(organization_id: RecordId, payload: Payload, person: SignedIn) -> dict:
    with transaction() as conn:
        return organizations.update(conn, organization_id, payload, by=person.id)


@router.get("/organizations/{organization_id}/delete-preview", response_model=DeletePreview)
def preview_organization_delete(organization_id: RecordId) -> dict:
    with transaction() as conn:
        return deletes.preview(conn, "organization", organization_id)


@router.delete("/organizations/{organization_id}", response_model=DeletePreview)
def delete_organization(organization_id: RecordId, person: SignedIn) -> dict:
    with transaction() as conn:
        return deletes.delete(conn, "organization", organization_id, by=person.id)


# ---------- contacts ----------


@router.get("/contacts", response_model=list[ContactOut])
def list_contacts() -> list[dict]:
    with transaction() as conn:
        return contacts.list_all(conn)


@router.post("/contacts", status_code=status.HTTP_201_CREATED, response_model=ContactDetail)
def create_contact(payload: Payload, person: SignedIn) -> dict:
    with transaction() as conn:
        return contacts.create(conn, payload, by=person.id)


@router.get("/contacts/{contact_id}", response_model=ContactDetail)
def get_contact(contact_id: RecordId) -> dict:
    with transaction() as conn:
        return contacts.get(conn, contact_id)


@router.patch("/contacts/{contact_id}", response_model=ContactDetail)
def update_contact(contact_id: RecordId, payload: Payload, person: SignedIn) -> dict:
    with transaction() as conn:
        return contacts.update(conn, contact_id, payload, by=person.id)


@router.get("/contacts/{contact_id}/delete-preview", response_model=DeletePreview)
def preview_contact_delete(contact_id: RecordId) -> dict:
    with transaction() as conn:
        return deletes.preview(conn, "contact", contact_id)


@router.delete("/contacts/{contact_id}", response_model=DeletePreview)
def delete_contact(contact_id: RecordId, person: SignedIn) -> dict:
    with transaction() as conn:
        return deletes.delete(conn, "contact", contact_id, by=person.id)


# ---------- deals ----------


@router.get("/deals", response_model=list[DealOut])
def list_deals() -> list[dict]:
    with transaction() as conn:
        return deals.list_all(conn)


@router.post("/deals", status_code=status.HTTP_201_CREATED, response_model=DealOut)
def create_deal(payload: Payload, person: SignedIn) -> dict:
    with transaction() as conn:
        return deals.create(conn, payload, by=person.id)


@router.get("/deals/{deal_id}", response_model=DealOut)
def get_deal(deal_id: RecordId) -> dict:
    with transaction() as conn:
        return deals.get(conn, deal_id)


@router.patch("/deals/{deal_id}", response_model=DealOut)
def update_deal(deal_id: RecordId, payload: Payload, person: SignedIn) -> dict:
    with transaction() as conn:
        return deals.update(conn, deal_id, payload, by=person.id)


@router.get("/deals/{deal_id}/delete-preview", response_model=DeletePreview)
def preview_deal_delete(deal_id: RecordId) -> dict:
    with transaction() as conn:
        return deletes.preview(conn, "deal", deal_id)


@router.delete("/deals/{deal_id}", response_model=DeletePreview)
def delete_deal(deal_id: RecordId, person: SignedIn) -> dict:
    with transaction() as conn:
        return deletes.delete(conn, "deal", deal_id, by=person.id)


@router.post("/deals/{deal_id}/move", response_model=DealOut)
def move_deal(deal_id: RecordId, payload: Payload, person: SignedIn) -> dict:
    with transaction() as conn:
        return deals.move(conn, deal_id, payload, by=person.id)


# ---------- activities ----------


@router.get("/activities", response_model=list[ActivityOut])
def list_activities(contact_id: FilterId = None, deal_id: FilterId = None) -> list[dict]:
    with transaction() as conn:
        return activities.timeline(conn, contact_id=contact_id, deal_id=deal_id)


@router.post("/activities", status_code=status.HTTP_201_CREATED, response_model=ActivityOut)
def create_activity(payload: Payload, person: SignedIn) -> dict:
    with transaction() as conn:
        return activities.create(conn, payload, by=person.id)


@router.patch("/activities/{activity_id}", response_model=ActivityOut)
def update_activity(activity_id: RecordId, payload: Payload, person: SignedIn) -> dict:
    with transaction() as conn:
        return activities.update(conn, activity_id, payload, by=person.id)


@router.delete("/activities/{activity_id}", response_model=DeletePreview)
def delete_activity(activity_id: RecordId, person: SignedIn) -> dict:
    with transaction() as conn:
        return deletes.delete(conn, "activity", activity_id, by=person.id)
