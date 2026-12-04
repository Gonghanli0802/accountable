"""Settings shared by every area: where the database lives."""

import os
from pathlib import Path

PACKAGE_DIR = Path(__file__).resolve().parent
BACKEND_DIR = PACKAGE_DIR.parent
REPO_DIR = BACKEND_DIR.parent
DEFAULT_DB_PATH = BACKEND_DIR / "data" / "accountable.db"


def database_path() -> Path:
    """The SQLite file, from ACCOUNTABLE_DB_PATH or the default in backend/data/."""
    configured = os.environ.get("ACCOUNTABLE_DB_PATH")
    return Path(configured).resolve() if configured else DEFAULT_DB_PATH


def database_url() -> str:
    """Everything opens the database through this URL.

    Moving to Postgres later only changes this function.
    """
    return f"sqlite:///{database_path()}"
