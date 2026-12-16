"""Checks for every CRM record, with messages written for people.

Each model is checked against the whole record as it will be saved (for an edit, the stored
record with the changes laid over it), so a record left unlinked by a delete can be read but
not saved until the link is chosen again. The frontend's Zod schemas use the same limits and messages.
"""

import re
from datetime import date, datetime
from typing import Any, overload
from urllib.parse import urlparse

from email_validator import EmailNotValidError, validate_email
from pydantic import BaseModel, ConfigDict, field_validator
from pydantic_core import PydanticCustomError

from accountable import clock
from accountable.crm import stages

MAX_VALUE = 100_000_000
WEBSITE_LIMIT = 500
MAX_ID = 2**31 - 1  # The largest id a Postgres Integer holds. A bigger one can't name a record.
CONTACT_STATUSES = ("lead", "qualified", "customer")
ACTIVITY_TYPES = ("note", "call", "email")
STAGE_CHANGE = "stage_change"


def problem(message: str) -> PydanticCustomError:
    # Pydantic wants a fixed template, so the message goes in as its only value.
    return PydanticCustomError("problem", "{message}", {"message": message})


@overload
def text(value: Any, *, limit: int, required: str) -> str: ...
@overload
def text(value: Any, *, limit: int, required: None = None) -> str | None: ...
def text(value: Any, *, limit: int, required: str | None = None) -> str | None:
    """Trimmed text, or None when empty. Too long, or empty when required, is refused."""
    if value is None:
        value = ""
    if not isinstance(value, str):
        raise problem("Enter text")
    value = value.strip()
    if not value:
        if required is not None:
            raise problem(required)
        return None
    if len(value) > limit:
        raise problem(f"Use {limit:,} characters or fewer")
    return value


def link(value: Any, required: str) -> int:
    """The id of a linked record. Required when a record is added or edited."""
    if value is None or value == "":
        raise problem(required)
    if isinstance(value, bool):
        raise problem(required)
    try:
        number = int(value)
    except (TypeError, ValueError):
        raise problem(required) from None
    if number != value and str(number) != str(value):
        raise problem(required)
    if not 1 <= number <= MAX_ID:
        raise problem(required)
    return number


def optional_link(value: Any, required: str) -> int | None:
    """The id of a linked record that may be left out."""
    if value is None:
        return None
    return link(value, required)


def whole_number(value: Any, *, required: str, invalid: str) -> int:
    if value is None or value == "":
        raise problem(required)
    if isinstance(value, bool):
        raise problem(invalid)
    if isinstance(value, float):
        if not value.is_integer():
            raise problem(invalid)
        return int(value)
    if isinstance(value, str):
        value = value.strip().replace(",", "")
        if not re.fullmatch(r"-?[0-9]+", value):
            raise problem(invalid)
        return int(value)
    if isinstance(value, int):
        return value
    raise problem(invalid)


class Checked(BaseModel):
    # Defaults are checked too, so a missing required field gets its own message.
    model_config = ConfigDict(validate_default=True, extra="ignore")


class OrganizationIn(Checked):
    name: str | None = None
    website: str | None = None
    industry: str | None = None
    notes: str | None = None

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, value: Any) -> str | None:
        return text(value, limit=200, required="Enter a name")

    @field_validator("website", mode="before")
    @classmethod
    def _website(cls, value: Any) -> str | None:
        value = text(value, limit=WEBSITE_LIMIT)
        if value is None:
            return None
        if not value.lower().startswith(("http://", "https://")):
            value = "https://" + value
        parsed = urlparse(value)
        host = parsed.hostname or ""
        if " " in value or "." not in host or host.startswith(".") or host.endswith("."):
            raise problem("Enter a valid web address")
        if len(value) > WEBSITE_LIMIT:  # The column holds the address with https:// added.
            raise problem(f"Use {WEBSITE_LIMIT:,} characters or fewer")
        return value

    @field_validator("industry", mode="before")
    @classmethod
    def _industry(cls, value: Any) -> str | None:
        return text(value, limit=100)

    @field_validator("notes", mode="before")
    @classmethod
    def _notes(cls, value: Any) -> str | None:
        return text(value, limit=5000)


class ContactIn(Checked):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None
    status: str = "lead"

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, value: Any) -> str | None:
        return text(value, limit=200, required="Enter a name")

    @field_validator("email", mode="before")
    @classmethod
    def _email(cls, value: Any) -> str | None:
        value = text(value, limit=320, required="Enter an email address")
        try:
            validate_email(value, check_deliverability=False)
        except EmailNotValidError:
            raise problem("Enter a valid email address") from None
        return value

    @field_validator("phone", mode="before")
    @classmethod
    def _phone(cls, value: Any) -> str | None:
        return text(value, limit=50)

    @field_validator("job_title", mode="before")
    @classmethod
    def _job_title(cls, value: Any) -> str | None:
        return text(value, limit=100)

    @field_validator("organization_id", mode="before")
    @classmethod
    def _organization(cls, value: Any) -> int:
        return link(value, "Choose an organization")

    @field_validator("status", mode="before")
    @classmethod
    def _status(cls, value: Any) -> str:
        if value is None or value == "":
            return "lead"
        if value not in CONTACT_STATUSES:
            raise problem("Choose a status")
        return value


class DealIn(Checked):
    name: str | None = None
    organization_id: int | None = None
    contact_id: int | None = None
    stage: str = "intro_call"
    value: int | None = None
    probability: int | None = None
    close_date: date | None = None

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, value: Any) -> str | None:
        return text(value, limit=200, required="Enter a name")

    @field_validator("organization_id", mode="before")
    @classmethod
    def _organization(cls, value: Any) -> int:
        return link(value, "Choose an organization")

    @field_validator("contact_id", mode="before")
    @classmethod
    def _contact(cls, value: Any) -> int:
        return link(value, "Choose a main contact")

    @field_validator("stage", mode="before")
    @classmethod
    def _stage(cls, value: Any) -> str:
        if value is None or value == "":
            return "intro_call"
        if not isinstance(value, str) or not stages.is_stage(value):
            raise problem("Choose a stage")
        return value

    @field_validator("value", mode="before")
    @classmethod
    def _value(cls, value: Any) -> int:
        number = whole_number(
            value, required="Enter a value", invalid="Enter a whole number of dollars"
        )
        if not 0 <= number <= MAX_VALUE:
            raise problem("Enter a value from $0 to $100,000,000 USD")
        return number

    @field_validator("probability", mode="before")
    @classmethod
    def _probability(cls, value: Any) -> int | None:
        if value is None or value == "":
            return None  # The stage's usual probability is used.
        number = whole_number(
            value, required="Enter a probability", invalid="Enter a whole percent"
        )
        if not 0 <= number <= 100:
            raise problem("Enter a probability from 0 to 100")
        return number

    @field_validator("close_date", mode="before")
    @classmethod
    def _close_date(cls, value: Any) -> Any:
        if value is None or value == "":
            raise problem("Choose a close date")
        return value


def _occurred_at(value: Any) -> Any:
    if value is None or value == "":
        raise problem("Enter the date and time")
    return value


def _local(value: datetime) -> datetime:
    """Times are kept as the team's clock time, without a zone (decision 18)."""
    return clock.to_team_time(value)


def _follow_up(value: Any) -> Any:
    return None if value == "" else value


class ActivityIn(Checked):
    type: str | None = None
    description: str | None = None
    occurred_at: datetime | None = None
    contact_id: int | None = None
    deal_id: int | None = None
    follow_up_date: date | None = None
    done: bool = False

    @field_validator("type", mode="before")
    @classmethod
    def _type(cls, value: Any) -> str:
        if value not in ACTIVITY_TYPES:
            raise problem("Choose a type")
        return value

    @field_validator("description", mode="before")
    @classmethod
    def _description(cls, value: Any) -> str | None:
        return text(value, limit=5000, required="Enter a description")

    @field_validator("contact_id", mode="before")
    @classmethod
    def _contact(cls, value: Any) -> int | None:
        return optional_link(value, "Choose a contact")

    @field_validator("deal_id", mode="before")
    @classmethod
    def _deal(cls, value: Any) -> int | None:
        return optional_link(value, "Choose a deal")

    @field_validator("occurred_at", mode="before")
    @classmethod
    def _occurred_at(cls, value: Any) -> Any:
        return _occurred_at(value)

    @field_validator("occurred_at", mode="after")
    @classmethod
    def _occurred_local(cls, value: datetime) -> datetime:
        return _local(value)

    @field_validator("follow_up_date", mode="before")
    @classmethod
    def _follow_up(cls, value: Any) -> Any:
        return _follow_up(value)

    @field_validator("done", mode="before")
    @classmethod
    def _done(cls, value: Any) -> Any:
        return False if value is None else value


class ActivityEdit(Checked):
    """An edit: type, description, date and time, follow-up date and done. Never the contact or deal."""

    type: str | None = None
    description: str | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool = False

    @field_validator("type", mode="before")
    @classmethod
    def _type(cls, value: Any) -> str:
        if value not in (*ACTIVITY_TYPES, STAGE_CHANGE):
            raise problem("Choose a type")
        return value

    @field_validator("description", mode="before")
    @classmethod
    def _description(cls, value: Any) -> str | None:
        return text(value, limit=5000, required="Enter a description")

    @field_validator("occurred_at", mode="before")
    @classmethod
    def _occurred_at(cls, value: Any) -> Any:
        return _occurred_at(value)

    @field_validator("occurred_at", mode="after")
    @classmethod
    def _occurred_local(cls, value: datetime) -> datetime:
        return _local(value)

    @field_validator("follow_up_date", mode="before")
    @classmethod
    def _follow_up(cls, value: Any) -> Any:
        return _follow_up(value)

    @field_validator("done", mode="before")
    @classmethod
    def _done(cls, value: Any) -> Any:
        return False if value is None else value


class MoveIn(Checked):
    stage: str = ""
    index: int = 0

    @field_validator("stage", mode="before")
    @classmethod
    def _stage(cls, value: Any) -> str:
        if not isinstance(value, str) or not stages.is_stage(value):
            raise problem("Choose a stage")
        return value

    @field_validator("index", mode="before")
    @classmethod
    def _index(cls, value: Any) -> int:
        if value is None:
            return 0
        return max(0, whole_number(value, required="Choose a place", invalid="Choose a place"))


# ---------- replies ----------
# Every reply has a model, so its shape is written down in one place and checked on the way out.
# frontend/src/crm/types.ts mirrors these.


class Reply(BaseModel):
    pass


class StageOut(Reply):
    key: str
    name: str
    short: str
    probability: int
    open: bool
    color: str


class Stamped(Reply):
    id: int
    created_at: datetime
    updated_at: datetime


class Who(Reply):
    """Who added the record and who last changed it, as shown names, or None (decision 21)."""

    added_by: str | None
    changed_by: str | None


class OrganizationOut(Stamped):
    name: str
    website: str | None
    industry: str | None
    notes: str | None


class OrganizationListItem(OrganizationOut):
    contact_count: int
    open_deal_count: int
    open_pipeline: int


class OrganizationContact(Reply):
    id: int
    name: str
    job_title: str | None
    status: str
    email: str


class LinkedDeal(Reply):
    id: int
    name: str
    stage: str
    value: int
    probability: int
    close_date: date


class OrganizationDetail(OrganizationOut, Who):
    contacts: list[OrganizationContact]
    deals: list[LinkedDeal]


class ContactOut(Stamped):
    organization_id: int | None
    organization_name: str | None
    name: str
    email: str
    phone: str | None
    job_title: str | None
    status: str


class ContactDeal(LinkedDeal):
    organization_id: int | None
    organization_name: str | None


class ContactDetail(ContactOut, Who):
    deals: list[ContactDeal]


class DealOut(Stamped, Who):
    organization_id: int | None
    contact_id: int | None
    name: str
    stage: str
    value: int
    probability: int
    close_date: date
    position: int
    lost_at_stage: str | None
    organization_name: str | None
    contact_name: str | None
    contact_organization_id: int | None
    contact_organization_name: str | None


class ActivityOut(Stamped, Who):
    contact_id: int | None
    deal_id: int | None
    type: str
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    from_stage: str | None
    to_stage: str | None
    contact_name: str | None
    deal_name: str | None


class DeletedCounts(Reply):
    deals: int
    activities: int


class KeptCounts(Reply):
    contacts: int
    deals: int


class DeletePreview(Reply):
    kind: str
    id: int
    name: str
    deletes: DeletedCounts
    keeps: KeptCounts


class Figures(Reply):
    revenue_won_this_month: int
    revenue_won_last_month: int
    open_pipeline: int
    open_deal_count: int
    expected_revenue: int
    overdue_follow_ups: int
    oldest_overdue: date | None


class MonthCount(Reply):
    month: str
    revenue_won: int
    deals_won: int
    deals_lost: int


class FunnelCount(Reply):
    stage: str
    reached: int
    value: int
    still_here: int
    lost_here: int


class FollowUps(Reply):
    overdue: list[ActivityOut]
    today: list[ActivityOut]
    coming_up: list[ActivityOut]


class SearchOrganization(Reply):
    id: int
    name: str
    industry: str | None


class SearchContact(Reply):
    id: int
    name: str
    organization_name: str | None


class SearchDeal(Reply):
    id: int
    name: str
    organization_name: str | None
    stage: str


class OrganizationResults(Reply):
    total: int
    results: list[SearchOrganization]


class ContactResults(Reply):
    total: int
    results: list[SearchContact]


class DealResults(Reply):
    total: int
    results: list[SearchDeal]


class SearchOut(Reply):
    """Up to five of each kind, closest first, with each kind's total (decision 22)."""

    organizations: OrganizationResults
    contacts: ContactResults
    deals: DealResults


class DashboardOut(Reply):
    today: date
    figures: Figures
    months: list[MonthCount]
    funnel: list[FunnelCount]
    follow_ups: FollowUps
    recent: list[ActivityOut]
