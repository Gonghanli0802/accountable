"""Search: organizations, contacts and deals by part of their name, and nothing else (decision 22).

The names are read with the fields each result's line needs, and matched here in Python with
str.lower(), so the search works the same on SQLite (whose lower() folds only ASCII) and Postgres
(whose lower() depends on the database's locale), and % and _ are ordinary characters. Accents
still count: "JOSÉ" finds "José", and "jose" doesn't.
"""

from collections.abc import Iterable
from typing import Any

from sqlalchemy import Connection, Select, select

from accountable.crm.tables import contacts, deals, organizations

PER_KIND = 5
# No name can be longer, so longer text can't match anything.
MAX_LENGTH = 200


def _ranked(rows: Iterable[dict[str, Any]], text: str) -> dict[str, Any]:
    """The rows whose name contains the text: names that start with it first, then the rest, each A to Z."""
    found = [row for row in rows if text in row["name"].lower()]
    found.sort(
        key=lambda row: (not row["name"].lower().startswith(text), row["name"].lower(), row["id"])
    )
    return {"total": len(found), "results": found[:PER_KIND]}


def _organization_name_joined(table) -> Any:
    return table.outerjoin(organizations, table.c.organization_id == organizations.c.id)


def _queries() -> dict[str, Select]:
    return {
        "organizations": select(organizations.c.id, organizations.c.name, organizations.c.industry),
        "contacts": select(
            contacts.c.id, contacts.c.name, organizations.c.name.label("organization_name")
        ).select_from(_organization_name_joined(contacts)),
        "deals": select(
            deals.c.id,
            deals.c.name,
            organizations.c.name.label("organization_name"),
            deals.c.stage,
        ).select_from(_organization_name_joined(deals)),
    }


def search(conn: Connection, q: str) -> dict[str, Any]:
    """Up to five of each kind whose name contains q, ignoring case, with each kind's total."""
    text = q.strip().lower()
    queries = _queries()
    if not text or len(text) > MAX_LENGTH:
        return {kind: {"total": 0, "results": []} for kind in queries}
    return {
        kind: _ranked((dict(row._mapping) for row in conn.execute(query)), text)
        for kind, query in queries.items()
    }
