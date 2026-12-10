"""Supabase mode serves the built frontend from `frontend/dist`, beside the API, from one address.

Every address outside /api that isn't a built file gets the app's page, so a refresh on
`/deals/12` stays on it. The page carries the Supabase settings the browser needs, which is
also how the browser knows it's in Supabase mode.
"""

import json
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles

from accountable.config import REPO_DIR
from accountable.errors import NotFound

DIST_DIR = REPO_DIR / "frontend" / "dist"


def page_with_config(page: str, config: dict[str, str]) -> str:
    """The page with the config added before </head>, with `<` escaped so a value can't end the script."""
    data = json.dumps(config).replace("<", "\\u003c")
    script = f'<script type="application/json" id="accountable-config">{data}</script>'
    return page.replace("</head>", f"{script}\n  </head>", 1)


def install_frontend(app: FastAPI, config: dict[str, str], dist: Path = DIST_DIR) -> None:
    """Add after the API routes, and the catch-all for unknown ones, so they match first."""
    page = page_with_config((dist / "index.html").read_text(encoding="utf-8"), config)
    app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def app_page(path: str) -> HTMLResponse:
        if path == "api":
            raise NotFound()  # The API's own address is a JSON 404, not the page.
        return HTMLResponse(page, headers={"Cache-Control": "no-cache"})
