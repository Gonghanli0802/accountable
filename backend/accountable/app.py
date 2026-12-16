"""The FastAPI app, for either mode (decision 17). The module that's started decides the mode:
`accountable.main` is local mode and `accountable.web` is Supabase mode, never a setting."""

import os
from collections.abc import Mapping
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from pathlib import Path

from fastapi import FastAPI
from starlette.middleware.trustedhost import TrustedHostMiddleware

from accountable import clock, db
from accountable.auth import install_sign_in
from accountable.auth.tokens import LocalTokens, SupabaseTokens, Tokens
from accountable.cli import fill_with_sample
from accountable.config import SupabaseSettings, database_url, local_key_path
from accountable.crm.routes import router as crm_router
from accountable.errors import NotFound, install_handlers
from accountable.frontend import DIST_DIR, install_frontend
from accountable.upgrade import has_accountable_tables, upgrade_in

# Refusing other Host headers stops a web page from reaching the API through DNS rebinding
# (a site name that's made to point at 127.0.0.1).
LOCAL_HOSTS = ["localhost", "127.0.0.1"]


@dataclass(frozen=True)
class Mode:
    database_url: str
    tokens: Tokens
    allowed_hosts: list[str]
    # Supabase mode serves the built page, carrying these settings for the browser.
    page_config: dict[str, str] | None = None
    frontend_dir: Path = field(default=DIST_DIR)


def local_mode() -> Mode:
    """The local SQLite file and the made-up teammates. The Supabase settings are never read."""
    return Mode(
        database_url=database_url(),
        tokens=LocalTokens(local_key_path()),
        allowed_hosts=LOCAL_HOSTS,
    )


def supabase_mode(
    settings: SupabaseSettings,
    environ: Mapping[str, str] | None = None,
    frontend_dir: Path = DIST_DIR,
) -> Mode:
    """Postgres and Auth on Supabase. On Render it also answers to its own address."""
    environ = os.environ if environ is None else environ
    render_host = environ.get("RENDER_EXTERNAL_HOSTNAME", "").strip()
    return Mode(
        database_url=settings.database_url,
        tokens=SupabaseTokens(settings.supabase_url),
        allowed_hosts=LOCAL_HOSTS + ([render_host] if render_host else []),
        page_config={
            "supabaseUrl": settings.supabase_url,
            "supabasePublishableKey": settings.publishable_key,
        },
        frontend_dir=frontend_dir,
    )


def prepare_database(url: str) -> None:
    """Bring the database up to the latest migration, and fill a new one with the sample data.

    New means it has none of Accountable's tables (decision 9), so a database emptied by
    `npm run clear`, or sample records the team deleted, stay gone. It's all one transaction, under
    the lock every change takes: of two servers starting at once on a new database, only the
    first loads the sample data, and a start that stops part way leaves the database new.
    """
    with db.schema_transaction(url) as conn:
        is_new = not has_accountable_tables(conn)
        upgrade_in(conn)
        if is_new:
            fill_with_sample(conn)


def create_app(mode: Mode) -> FastAPI:
    clock.team_zone()  # An unknown time zone stops at start, not on the first request.
    serves_page = mode.page_config is not None
    if serves_page and not (mode.frontend_dir / "index.html").exists():
        raise SystemExit("Build the frontend first (npm start does): frontend/dist is missing.")

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        db.use_database(mode.database_url)
        prepare_database(mode.database_url)
        yield
        db.use_database(None)

    # In Supabase mode every address outside /api is the app's page, so FastAPI's own docs are off.
    app = FastAPI(
        title="Accountable",
        lifespan=lifespan,
        docs_url=None if serves_page else "/docs",
        redoc_url=None if serves_page else "/redoc",
        openapi_url=None if serves_page else "/openapi.json",
    )
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=mode.allowed_hosts)
    install_handlers(app)
    install_sign_in(app, mode.tokens)
    app.include_router(crm_router, prefix="/api")
    install_unknown_api_routes(app)
    if mode.page_config is not None:  # Supabase mode
        install_frontend(app, mode.page_config, mode.frontend_dir)
    return app


def install_unknown_api_routes(app: FastAPI) -> None:
    """Any other /api address, with any method, is a JSON 404 (so Supabase mode has no sign-in route)."""

    @app.api_route(
        "/api/{path:path}",
        methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        include_in_schema=False,
    )
    def unknown_api_route(path: str) -> None:
        raise NotFound()
