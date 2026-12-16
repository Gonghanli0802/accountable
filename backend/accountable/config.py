"""Settings shared by every area: local mode's files, and Supabase mode's settings.

Local mode (`npm run dev`, `seed`, `clear` and every test) never reads the Supabase settings,
even when they're in the environment. Only Supabase mode (`accountable.web`) asks for them.
"""

import os
import re
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

PACKAGE_DIR = Path(__file__).resolve().parent
BACKEND_DIR = PACKAGE_DIR.parent
REPO_DIR = BACKEND_DIR.parent
DEFAULT_DB_PATH = BACKEND_DIR / "data" / "accountable.db"


def database_path() -> Path:
    """The local SQLite file, from ACCOUNTABLE_DB_PATH or the default in backend/data/."""
    configured = os.environ.get("ACCOUNTABLE_DB_PATH")
    return Path(configured).resolve() if configured else DEFAULT_DB_PATH


def database_url() -> str:
    """The local SQLite file's URL."""
    return f"sqlite:///{database_path()}"


def local_key_path() -> Path:
    """The key local mode signs its sessions with, beside the local database, so each test run has its own."""
    return database_path().with_name("local-session.key")


SUPABASE_SETTINGS = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")

# The key goes into every page, signed in or not, so only a publishable key may be used. Supabase's
# secret keys get past row level security.
PUBLISHABLE_KEY = re.compile(r"sb_publishable_[A-Za-z0-9_-]+")


@dataclass(frozen=True)
class SupabaseSettings:
    database_url: str
    supabase_url: str
    publishable_key: str

    @classmethod
    def from_environment(cls, environ: Mapping[str, str] | None = None) -> "SupabaseSettings":
        """The three settings, or a stop at start naming each one that's missing, or when the
        key isn't a publishable one.

        There's no falling back to local mode: that would hide the mistake.
        """
        environ = os.environ if environ is None else environ
        values = {name: environ.get(name, "").strip() for name in SUPABASE_SETTINGS}
        missing = [name for name, value in values.items() if not value]
        if missing:
            raise SystemExit(
                f"Accountable can't start in Supabase mode: {', '.join(missing)} "
                f"{'is' if len(missing) == 1 else 'are'} missing. "
                "Set them in .env for npm start, or in Render's dashboard."
            )
        if not PUBLISHABLE_KEY.fullmatch(values["SUPABASE_PUBLISHABLE_KEY"]):
            raise SystemExit(
                "Accountable can't start in Supabase mode: SUPABASE_PUBLISHABLE_KEY must be "
                "Supabase's publishable key (sb_publishable_...). Never use a secret key there: "
                "it goes into every page."
            )
        return cls(
            database_url=sqlalchemy_url(values["DATABASE_URL"]),
            supabase_url=values["SUPABASE_URL"].rstrip("/"),
            publishable_key=values["SUPABASE_PUBLISHABLE_KEY"],
        )


def sqlalchemy_url(url: str) -> str:
    """Supabase gives `postgresql://...`; SQLAlchemy needs to be told to use psycopg 3."""
    for scheme in ("postgresql://", "postgres://"):
        if url.startswith(scheme):
            return "postgresql+psycopg://" + url.removeprefix(scheme)
    return url
