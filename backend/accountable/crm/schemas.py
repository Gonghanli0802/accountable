"""Checks for every CRM record, with messages written for people.

Each model is checked against the whole record as it will be saved (for an edit, the stored
record with the changes laid over it), so a record left unlinked by a delete can be read but
not saved until the link is chosen again. The frontend's Zod schemas use the same limits and messages.
"""

from datetime import date, datetime
from typing import Any
from urllib.parse import urlparse

from email_validator import EmailNotValidError, validate_email
from pydantic import BaseModel, ConfigDict, field_validator
from pydantic_core import PydanticCustomError

from accountable.crm import stages

MAX_VALUE = 100_000_000
CONTACT_STATUSES = ("lead", "qualified", "customer")
ACTIVITY_TYPES = ("note", "call", "email")
STAGE_CHANGE = "stage_change"


def problem(message: str) -> PydanticCustomError:
    return PydanticCustomError("problem", message)


def text(value: Any, *, limit: int, required: str | None = None) -> str | None:
    """Trimmed text, or None when empty. Too long, or empty when required, is refused."""
    if value is None:
        value = ""
    if not isinstance(value, str):
        raise problem("Enter text")
    value = value.strip()
    if not value:
        if required:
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
    return number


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
        if not value.lstrip("-").isdigit():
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
        value = text(value, limit=500)
        if value is None:
            return None
        if not value.lower().startswith(("http://", "https://")):
            value = "https://" + value
        parsed = urlparse(value)
        host = parsed.hostname or ""
        if " " in value or "." not in host or host.startswith(".") or host.endswith("."):
            raise problem("Enter a valid web address")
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
        number = whole_number(value, required="Enter a value", invalid="Enter a whole number of dollars")
        if not 0 <= number <= MAX_VALUE:
            raise problem("Enter a value from $0 to $100,000,000 USD")
        return number

    @field_validator("probability", mode="before")
    @classmethod
    def _probability(cls, value: Any) -> int | None:
        if value is None or value == "":
            return None  # The stage's usual probability is used.
        number = whole_number(value, required="Enter a probability", invalid="Enter a whole percent")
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
    """Times are kept in the computer's local time, without a zone."""
    if value.tzinfo is not None:
        value = value.astimezone().replace(tzinfo=None)
    return value.replace(microsecond=0)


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
    stage: str | None = None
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
