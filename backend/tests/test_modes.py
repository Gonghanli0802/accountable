"""Local mode and Supabase mode (decision 17): the command decides the mode, never the settings."""

import importlib
import json
import sys
import threading
from concurrent.futures import ThreadPoolExecutor, wait

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from accountable import db
from accountable.app import create_app, local_mode, prepare_database, supabase_mode
from accountable.auth.tokens import LocalTokens, SupabaseTokens
from accountable.cli import fill_with_sample
from accountable.config import REPO_DIR, SupabaseSettings, sqlalchemy_url
from accountable.crm.sample import delete_all
from accountable.crm.tables import activities, contacts, deals, organizations
from accountable.upgrade import has_accountable_tables, upgrade

SETTINGS = {
    "DATABASE_URL": "postgresql://postgres.project:secret@pooler.supabase.example:5432/postgres",
    "SUPABASE_URL": "https://project.supabase.example",
    "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_sample",
}


def counts(url: str) -> list[int]:
    with db.transaction(url) as conn:
        tables = (organizations, contacts, deals, activities)
        return [conn.scalar(select(func.count()).select_from(t)) or 0 for t in tables]


def test_local_mode_ignores_the_supabase_settings_in_the_environment(
    db_path, monkeypatch, tmp_path
):
    for name, value in SETTINGS.items():
        monkeypatch.setenv(name, value)
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'team.db'}")

    mode = local_mode()
    assert mode.database_url == f"sqlite:///{db_path}"
    assert isinstance(mode.tokens, LocalTokens)
    with TestClient(create_app(mode), base_url="http://localhost") as client:
        reply = client.post(
            "/api/auth/sign-in", json={"email": "nina@example.com", "password": "sample-password"}
        )
        assert reply.status_code == 200
        assert client.get("/", headers={}).status_code == 404  # It serves no page: Vite does.
    assert db_path.exists()
    assert not (tmp_path / "team.db").exists()


@pytest.mark.parametrize(
    "missing", [["DATABASE_URL"], ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"]]
)
def test_supabase_mode_stops_at_start_naming_each_missing_setting(missing):
    environ = {name: value for name, value in SETTINGS.items() if name not in missing}
    environ.update({name: "  " for name in missing[1:]})  # Only spaces is missing too.
    with pytest.raises(SystemExit) as stopped:
        SupabaseSettings.from_environment(environ)
    message = str(stopped.value)
    for name in missing:
        assert name in message
    for name in SETTINGS.keys() - set(missing):
        assert name not in message


@pytest.mark.parametrize(
    "key",
    [
        "sb_secret_sample",
        # A legacy key is a JWT, and the service_role one gets past row level security too.
        "eyJhbGci.eyJyb2xl.c2ln",
        "sb_publishable_two words",
    ],
)
def test_supabase_mode_stops_at_start_unless_the_key_is_a_publishable_one(key):
    with pytest.raises(SystemExit) as stopped:
        SupabaseSettings.from_environment({**SETTINGS, "SUPABASE_PUBLISHABLE_KEY": key})
    message = str(stopped.value)
    assert "SUPABASE_PUBLISHABLE_KEY must be Supabase's publishable key (sb_publishable_...)" in (
        message
    )
    assert "Never use a secret key there" in message
    assert key not in message  # The stop never prints the key.


def test_both_supabase_launches_keep_search_text_out_of_the_server_logs():
    """Uvicorn's access log has each address's query string, and a search's text names people."""
    start = json.loads((REPO_DIR / "package.json").read_text(encoding="utf-8"))["scripts"]["start"]
    render = yaml_start_command(REPO_DIR / "render.yaml")
    for command in (start, render):
        assert "uvicorn accountable.web:app" in command
        assert "--no-access-log" in command.split()


def yaml_start_command(path) -> str:
    lines = path.read_text(encoding="utf-8").splitlines()
    return next(line.split(":", 1)[1] for line in lines if line.strip().startswith("startCommand:"))


def test_starting_the_web_app_with_no_settings_stops_rather_than_falling_back_to_local_mode(
    monkeypatch,
):
    for name in SETTINGS:
        monkeypatch.delenv(name, raising=False)
    monkeypatch.delitem(sys.modules, "accountable.web", raising=False)
    with pytest.raises(SystemExit, match="DATABASE_URL, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY"):
        importlib.import_module("accountable.web")


def test_supabase_settings_from_the_environment():
    settings = SupabaseSettings.from_environment(
        {**SETTINGS, "SUPABASE_URL": "https://project.supabase.example/"}
    )
    assert settings.database_url.startswith("postgresql+psycopg://postgres.project:secret@")
    assert settings.supabase_url == "https://project.supabase.example"
    assert settings.publishable_key == "sb_publishable_sample"


@pytest.mark.parametrize(
    ("given", "used"),
    [
        ("postgresql://u:p@host:5432/db", "postgresql+psycopg://u:p@host:5432/db"),
        ("postgres://u:p@host/db", "postgresql+psycopg://u:p@host/db"),
        ("postgresql+psycopg://u@host/db", "postgresql+psycopg://u@host/db"),
    ],
)
def test_postgres_urls_use_psycopg(given, used):
    assert sqlalchemy_url(given) == used


def test_supabase_mode_checks_supabase_tokens(supabase_settings, built_frontend):
    mode = supabase_mode(supabase_settings, {}, built_frontend)
    assert isinstance(mode.tokens, SupabaseTokens)
    assert mode.page_config == {
        "supabaseUrl": "https://project.supabase.example",
        "supabasePublishableKey": "sb_publishable_sample",
    }


def host_answers(app, host: str) -> bool:
    with TestClient(app, base_url="http://localhost") as client:
        return client.get("/api/me", headers={"host": host}).status_code != 400


def test_local_mode_answers_only_to_this_computer(db_path, monkeypatch):
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "accountable.onrender.example")
    app = create_app(local_mode())
    assert host_answers(app, "localhost:8000")
    assert host_answers(app, "127.0.0.1:8000")
    assert not host_answers(app, "accountable.onrender.example")
    assert not host_answers(app, "evil.example")


def test_supabase_mode_also_answers_to_its_render_address(supabase_settings, built_frontend):
    on_render = {"RENDER_EXTERNAL_HOSTNAME": "accountable.onrender.example"}
    app = create_app(supabase_mode(supabase_settings, on_render, built_frontend))
    assert host_answers(app, "localhost:8000")
    assert host_answers(app, "accountable.onrender.example")
    assert not host_answers(app, "evil.example")

    app = create_app(supabase_mode(supabase_settings, {}, built_frontend))
    assert not host_answers(app, "accountable.onrender.example")


def test_the_sample_data_loads_once_into_a_database_accountable_has_never_used(
    supabase_settings, built_frontend, team_database
):
    def start():
        app = create_app(supabase_mode(supabase_settings, {}, built_frontend))
        with TestClient(app, base_url="http://localhost"):
            pass

    start()
    assert counts(team_database) == [6, 15, 12, 30]
    start()
    assert counts(team_database) == [6, 15, 12, 30]

    with db.transaction(team_database) as conn:
        delete_all(conn)  # The team deletes every record.
    start()
    assert counts(team_database) == [0, 0, 0, 0]


def test_a_database_with_accountables_tables_but_no_rows_is_not_new(
    supabase_settings, built_frontend, team_database
):
    upgrade(team_database)
    with TestClient(create_app(supabase_mode(supabase_settings, {}, built_frontend))):
        pass
    assert counts(team_database) == [0, 0, 0, 0]


def duplicate_positions(url: str) -> list[tuple[str, int]]:
    """Any place in a pipeline column held by more than one deal."""
    with db.transaction(url) as conn:
        held = select(deals.c.stage, deals.c.position).group_by(deals.c.stage, deals.c.position)
        return [
            (stage, position) for stage, position in conn.execute(held.having(func.count() > 1))
        ]


def test_two_servers_starting_at_once_on_a_new_database_load_the_sample_data_once(
    team_database, monkeypatch
):
    loading, carry_on = threading.Event(), threading.Event()

    def fill_slowly(conn):
        loading.set()
        carry_on.wait(timeout=5)
        fill_with_sample(conn)

    monkeypatch.setattr("accountable.app.fill_with_sample", fill_slowly)
    with ThreadPoolExecutor(max_workers=2) as servers:
        first = servers.submit(prepare_database, team_database)
        assert loading.wait(timeout=5)
        second = servers.submit(prepare_database, team_database)
        finished, _ = wait([second], timeout=0.2)
        assert not finished  # The second waits for the first to finish.
        carry_on.set()
        first.result(timeout=5)
        second.result(timeout=5)
    assert counts(team_database) == [6, 15, 12, 30]
    assert duplicate_positions(team_database) == []


def test_a_start_that_stops_part_way_leaves_the_database_new_for_the_next_one(
    team_database, monkeypatch
):
    def stop(_conn):
        raise RuntimeError("Stopped after migrating, before the sample data")

    monkeypatch.setattr("accountable.app.fill_with_sample", stop)
    with pytest.raises(RuntimeError, match="Stopped"):
        prepare_database(team_database)
    with db.transaction(team_database) as conn:
        assert not has_accountable_tables(conn)  # The migrations didn't stay either.

    monkeypatch.setattr("accountable.app.fill_with_sample", fill_with_sample)
    prepare_database(team_database)
    assert counts(team_database) == [6, 15, 12, 30]


def test_supabase_mode_needs_the_built_frontend(supabase_settings, tmp_path):
    with pytest.raises(SystemExit, match="Build the frontend"):
        create_app(supabase_mode(supabase_settings, {}, tmp_path / "nothing-built"))


def test_an_unknown_time_zone_stops_at_start(db_path, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TIME_ZONE", "America/Nowhere")
    with pytest.raises(Exception, match="America/Nowhere"):
        create_app(local_mode())
