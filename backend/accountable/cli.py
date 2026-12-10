"""The backend's commands: `seed` and `clear`.

    uv run python -m accountable.cli seed    deletes every row and loads the sample data
    uv run python -m accountable.cli clear   deletes every row and keeps the tables

Both only ever change the local file, even with DATABASE_URL in the environment, so nobody can
reset or empty the team's data on Supabase from a laptop (decision 9). They bring it up to the
latest migration first. Each area provides its own delete_all and load_sample. People are
emptied too: each one is saved again from their token on their next request.
"""

import sys

from accountable import clock
from accountable.auth import people
from accountable.config import database_path, database_url
from accountable.crm import sample as crm_sample
from accountable.db import transaction
from accountable.upgrade import upgrade

AREAS = [crm_sample]


def _delete_every_row(conn) -> None:
    for area in reversed(AREAS):
        area.delete_all(conn)
    people.delete_all(conn)


def load_sample(url: str | None = None) -> None:
    """Load the sample data into a database, the local file unless another URL is given."""
    with transaction(url or database_url()) as conn:
        for area in AREAS:
            area.load_sample(conn, clock.today())


def seed() -> None:
    url = database_url()
    upgrade(url)
    with transaction(url) as conn:
        _delete_every_row(conn)
        for area in AREAS:
            area.load_sample(conn, clock.today())


def clear() -> None:
    url = database_url()
    upgrade(url)
    with transaction(url) as conn:
        _delete_every_row(conn)


COMMANDS = {"seed": seed, "clear": clear}


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if len(args) != 1 or args[0] not in COMMANDS:
        print("Usage: python -m accountable.cli seed|clear", file=sys.stderr)
        return 2
    COMMANDS[args[0]]()
    done = "loaded the sample data into" if args[0] == "seed" else "deleted every row from"
    print(f"Accountable: {done} {database_path()}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
