"""Supabase mode starts only when its project lets nobody sign up. A stand-in for Supabase Auth
answers on this computer, so no test needs the internet."""

import importlib
import json
import socket
import sys
import threading
from collections.abc import Iterator
from dataclasses import dataclass, field
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest

from accountable.auth.sign_ups import require_sign_ups_off
from accountable.config import SupabaseSettings

PUBLISHABLE_KEY = "sb_publishable_sample"


@dataclass
class StandInAuth:
    url: str = ""
    status: int = 200
    body: bytes = json.dumps({"disable_signup": True}).encode()
    requests: list[tuple[str, str | None]] = field(default_factory=list)

    def answers(self, settings: object) -> None:
        self.body = json.dumps(settings).encode()

    def settings(self) -> SupabaseSettings:
        return SupabaseSettings(
            database_url="sqlite://", supabase_url=self.url, publishable_key=PUBLISHABLE_KEY
        )


@pytest.fixture
def auth(monkeypatch) -> Iterator[StandInAuth]:
    for name in ("http_proxy", "HTTP_PROXY", "all_proxy", "ALL_PROXY"):
        monkeypatch.delenv(name, raising=False)
    stand_in = StandInAuth()

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            stand_in.requests.append((self.path, self.headers.get("apikey")))
            self.send_response(stand_in.status)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(stand_in.body)

        def log_message(self, format: str, *args: object) -> None:
            pass  # Keep the test output quiet.

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    stand_in.url = f"http://127.0.0.1:{server.server_port}"
    threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.01}).start()
    yield stand_in
    server.shutdown()
    server.server_close()


def test_it_starts_when_the_project_lets_nobody_sign_up(auth):
    require_sign_ups_off(auth.settings())
    assert auth.requests == [("/auth/v1/settings", PUBLISHABLE_KEY)]


@pytest.mark.parametrize("answer", [{"disable_signup": False}, {}, {"disable_signup": "true"}, []])
def test_it_stops_at_start_unless_the_project_says_sign_ups_are_off(auth, answer):
    auth.answers(answer)
    with pytest.raises(SystemExit, match='Turn off "Allow new users to sign up"'):
        require_sign_ups_off(auth.settings())


def test_it_stops_at_start_when_supabase_refuses_the_key(auth):
    auth.status = 401
    with pytest.raises(SystemExit, match="couldn't ask Supabase whether sign-ups are off"):
        require_sign_ups_off(auth.settings())


def test_it_stops_at_start_when_supabase_doesnt_answer_with_json(auth):
    auth.body = b"<html>Not here</html>"
    with pytest.raises(SystemExit, match="couldn't ask Supabase whether sign-ups are off"):
        require_sign_ups_off(auth.settings())


def test_it_stops_at_start_when_supabase_cant_be_reached():
    with socket.socket() as closed:
        closed.bind(("127.0.0.1", 0))
        port = closed.getsockname()[1]
    settings = SupabaseSettings(
        database_url="sqlite://",
        supabase_url=f"http://127.0.0.1:{port}",
        publishable_key=PUBLISHABLE_KEY,
    )
    with pytest.raises(SystemExit, match="couldn't ask Supabase whether sign-ups are off"):
        require_sign_ups_off(settings)


def test_starting_the_web_app_stops_when_the_project_lets_anyone_sign_up(auth, monkeypatch):
    auth.answers({"disable_signup": False})
    monkeypatch.setenv("DATABASE_URL", "postgresql://postgres:secret@db.invalid:5432/postgres")
    monkeypatch.setenv("SUPABASE_URL", auth.url)
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", PUBLISHABLE_KEY)
    monkeypatch.delitem(sys.modules, "accountable.web", raising=False)
    with pytest.raises(SystemExit, match="lets anyone sign up"):
        importlib.import_module("accountable.web")
