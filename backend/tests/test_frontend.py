"""Supabase mode serves the built frontend, with the browser's Supabase settings in the page."""

import json
import re

import pytest
from fastapi.testclient import TestClient

from accountable.app import create_app, local_mode, supabase_mode
from accountable.config import SupabaseSettings
from accountable.frontend import page_with_config


def config_in(page: str) -> dict:
    found = re.search(
        r'<script type="application/json" id="accountable-config">(.*?)</script>', page
    )
    assert found, "no config in the page"
    return json.loads(found.group(1))


@pytest.fixture
def web(supabase_settings, built_frontend):
    app = create_app(supabase_mode(supabase_settings, {}, built_frontend))
    with TestClient(app, base_url="http://localhost") as client:
        yield client


@pytest.mark.parametrize("path", ["/", "/deals/12", "/organizations"])
def test_every_page_address_gets_the_app_with_the_config(web, path):
    reply = web.get(path)
    assert reply.status_code == 200
    assert reply.headers["content-type"].startswith("text/html")
    assert '<div id="root"></div>' in reply.text
    assert config_in(reply.text) == {
        "supabaseUrl": "https://project.supabase.example",
        "supabasePublishableKey": "sb_publishable_sample",
    }
    # The config comes before </head>, so it's there before the app's script runs.
    assert reply.text.index("accountable-config") < reply.text.index("</head>")


def test_the_built_files_are_served(web):
    reply = web.get("/assets/app.js")
    assert reply.status_code == 200
    assert "Accountable" in reply.text
    assert web.get("/assets/missing.js").status_code == 404


def test_an_unknown_api_route_is_a_json_404_not_the_page(web):
    for path in ("/api/nothing", "/api", "/api/deals/12/nothing"):
        reply = web.get(path)
        assert reply.status_code == 404, path
        assert reply.headers["content-type"] == "application/json"


def test_a_value_cant_end_the_config_script():
    page = page_with_config(
        "<html><head></head><body></body></html>",
        {"supabaseUrl": "https://x.example", "supabasePublishableKey": "</script><script>bad()"},
    )
    assert page.count("</script>") == 1
    assert config_in(page)["supabasePublishableKey"] == "</script><script>bad()"


def test_the_config_holds_only_the_url_and_the_publishable_key(built_frontend, team_database):
    settings = SupabaseSettings(
        database_url=team_database,
        supabase_url="https://project.supabase.example",
        publishable_key="sb_publishable_sample",
    )
    with TestClient(create_app(supabase_mode(settings, {}, built_frontend))) as client:
        page = client.get("/", headers={"host": "localhost"}).text
    assert set(config_in(page)) == {"supabaseUrl", "supabasePublishableKey"}
    assert team_database not in page


def test_local_mode_doesnt_serve_the_page(db_path):
    with TestClient(create_app(local_mode()), base_url="http://localhost") as client:
        assert client.get("/").status_code == 404
        assert client.get("/deals/12").status_code == 404
