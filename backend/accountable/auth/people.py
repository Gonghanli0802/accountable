"""People: everyone who can sign in, saved from their token each time they use Accountable (decision 20).

Records point to a person by id, so a record added by someone else can show their name.
"""

import re
from dataclasses import dataclass

from sqlalchemy import Column, Connection, DateTime, String, Table, Text, delete, select
from sqlalchemy.dialects import postgresql, sqlite

from accountable import clock
from accountable.db import metadata

people = Table(
    "people",
    metadata,
    # Supabase's user id (a UUID), or a made-up teammate's in local mode.
    Column("id", String(36), primary_key=True),
    Column("email", String(320), nullable=False),
    # Text, not a length: it comes from Supabase, which sets no limit (migration 0004).
    Column("display_name", Text),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
)

_WORD_BREAKS = re.compile(r"[\s._-]+")


def shown_name(display_name: str | None, email: str) -> str:
    """The display name, or the part of the email before the @ when there's none."""
    name = (display_name or "").strip()
    return name or email.split("@", 1)[0]


def initials(name: str) -> str:
    """The first letters of the first and last words, in capitals: "Mary Ann de la Cruz" gives "MC"."""
    words = [word for word in _WORD_BREAKS.split(name) if word]
    if not words:
        return ""
    first, last = words[0], words[-1]
    return (first[0] if len(words) == 1 else first[0] + last[0]).upper()


@dataclass(frozen=True)
class Person:
    id: str
    email: str
    display_name: str | None = None

    @property
    def name(self) -> str:
        return shown_name(self.display_name, self.email)

    @property
    def initials(self) -> str:
        return initials(self.name)


def save_person(conn: Connection, person: Person) -> None:
    """Add the person, or bring their email and display name up to date. Writes only on a change."""
    stored = conn.execute(
        select(people.c.email, people.c.display_name).where(people.c.id == person.id)
    ).first()
    if stored is not None and tuple(stored) == (person.email, person.display_name):
        return
    now = clock.now()
    # Two first requests at once can't clash: the second insert becomes an update.
    dialect = postgresql if conn.dialect.name == "postgresql" else sqlite
    statement = dialect.insert(people).values(
        id=person.id,
        email=person.email,
        display_name=person.display_name,
        created_at=now,
        updated_at=now,
    )
    conn.execute(
        statement.on_conflict_do_update(
            index_elements=[people.c.id],
            set_={"email": person.email, "display_name": person.display_name, "updated_at": now},
        )
    )


def delete_all(conn: Connection) -> None:
    conn.execute(delete(people))
