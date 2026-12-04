"""The backend's commands: `seed` and `clear`.

    uv run python -m accountable.cli seed    deletes every row and loads the sample data
    uv run python -m accountable.cli clear   deletes every row and keeps the tables

Both bring the database up to the latest migration first. Each area provides its own
delete_all and load_sample.
"""

import sys

from accountable import clock
from accountable.config import database_path
from accountable.crm import sample as crm_sample
from accountable.db import transaction
from accountable.upgrade import upgrade

AREAS = [crm_sample]


def delete_all() -> None:
    with transaction() as conn:
        for area in reversed(AREAS):
            area.delete_all(conn)


def load_sample() -> None:
    with transaction() as conn:
        for area in AREAS:
            area.load_sample(conn, clock.today())


def seed() -> None:
    upgrade()
    with transaction() as conn:
        for area in reversed(AREAS):
            area.delete_all(conn)
        for area in AREAS:
            area.load_sample(conn, clock.today())


def clear() -> None:
    upgrade()
    delete_all()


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
