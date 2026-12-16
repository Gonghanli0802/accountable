"""Shared fixtures: a new database file for each test, a fixed today, no network, a signed-in test
client and record builders."""

import shutil
import socket
import threading
from collections.abc import Callable, Iterator, Mapping
from datetime import date, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest
from fastapi.testclient import TestClient

from accountable import clock, db
from accountable.app import create_app, local_mode
from accountable.auth.people import Person, save_person
from accountable.auth.teammates import TEAMMATES
from accountable.auth.tokens import LocalTokens
from accountable.config import local_key_path
from accountable.upgrade import upgrade

TODAY = date(2026, 6, 15)
NOW = datetime(2026, 6, 15, 10, 0, 0)

NINA, SAM, CASEY = TEAMMATES
BY = NINA.id  # Who the builders, and tests that call a record function directly, act as.


@pytest.fixture(autouse=True)
def fixed_clock(monkeypatch):
    monkeypatch.setattr(clock, "today", lambda: TODAY)
    monkeypatch.setattr(clock, "now", lambda: NOW)


_LOOPBACK = {"127.0.0.1", "::1", "localhost"}


@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    """Any test that tried to reach Supabase, or anywhere off this computer, fails."""
    real_connect, real_getaddrinfo = socket.socket.connect, socket.getaddrinfo

    def host_of(address) -> str:
        return address[0] if isinstance(address, tuple) else str(address)

    def connect(sock, address):
        if host_of(address) not in _LOOPBACK and sock.family != socket.AF_UNIX:
            raise RuntimeError(f"Tests must not use the network: {address}")
        return real_connect(sock, address)

    def getaddrinfo(host, *args, **kwargs):
        if host not in _LOOPBACK and host is not None:
            raise RuntimeError(f"Tests must not use the network: {host}")
        return real_getaddrinfo(host, *args, **kwargs)

    monkeypatch.setattr(socket.socket, "connect", connect)
    monkeypatch.setattr(socket, "getaddrinfo", getaddrinfo)


@pytest.fixture
def db_path(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    yield path
    db.use_database(None)
    db.dispose_engine()


@pytest.fixture(scope="session")
def upgraded_database(tmp_path_factory):
    """A database at the latest migration, made once: copying it is much faster than upgrading."""
    path = tmp_path_factory.mktemp("template") / "upgraded.db"
    url = f"sqlite:///{path}"
    upgrade(url)
    db.dispose_engine(url)
    return path


@pytest.fixture
def upgraded(db_path, upgraded_database):
    """This test's database file, already upgraded."""
    shutil.copyfile(upgraded_database, db_path)
    return db_path


@pytest.fixture
def engine(upgraded):
    return db.get_engine()


@pytest.fixture
def conn(engine):
    """A connection in a transaction, committed at the end of the test, with the teammates saved,
    so records can point at them."""
    with engine.begin() as connection:
        for person in TEAMMATES:
            save_person(connection, person)
        yield connection


def bearer(person: Person) -> dict[str, str]:
    """The header that signs a request in as this person, with this test's local key."""
    return {"Authorization": f"Bearer {LocalTokens(local_key_path()).sign(person)}"}


@pytest.fixture
def app(upgraded):
    """Local mode's app over an empty, upgraded database (the file exists before start-up, so no sample data)."""
    return create_app(local_mode())


@pytest.fixture
def client(app):
    """A test client signed in as Nina Hart."""
    with TestClient(app, base_url="http://localhost", headers=bearer(NINA)) as test_client:
        yield test_client


@pytest.fixture
def as_sam(app) -> dict[str, str]:
    """Headers for a request from a second teammate, Sam Okoro: `client.post(..., headers=as_sam)`."""
    return bearer(SAM)


# ---------- builders ----------
# Small helpers that add a record through the business functions, with sensible defaults.

from accountable.crm import activities as activity_records
from accountable.crm import contacts as contact_records
from accountable.crm import deals as deal_records
from accountable.crm import organizations as organization_records


class Builders:
    def __init__(self, conn, by: str = BY):
        self.conn = conn
        self.by = by
        self.count = 0

    def _n(self) -> int:
        self.count += 1
        return self.count

    def org(self, **fields) -> dict:
        return organization_records.create(
            self.conn, {"name": f"Organization {self._n()}", **fields}, by=self.by
        )

    def contact(self, org: dict | None = None, **fields) -> dict:
        org = org or self.org()
        n = self._n()
        return contact_records.create(
            self.conn,
            {
                "name": f"Contact {n}",
                "email": f"contact{n}@example.org",
                "organization_id": org["id"],
                **fields,
            },
            by=self.by,
        )

    def deal(self, contact: dict | None = None, **fields) -> dict:
        contact = contact or self.contact()
        return deal_records.create(
            self.conn,
            {
                "name": f"Deal {self._n()}",
                "organization_id": contact["organization_id"],
                "contact_id": contact["id"],
                "value": 10000,
                "close_date": "2026-09-30",
                **fields,
            },
            by=self.by,
        )

    def activity(self, *, deal: dict | None = None, contact: dict | None = None, **fields) -> dict:
        data = {
            "type": "note",
            "description": f"Activity {self._n()}",
            "occurred_at": "2026-06-01T09:00",
            **fields,
        }
        if deal:
            data["deal_id"] = deal["id"]
        if contact:
            data["contact_id"] = contact["id"]
        return activity_records.create(self.conn, data, by=self.by)


@pytest.fixture
def make(conn):
    return Builders(conn)


# ---------- Supabase mode, with no Supabase ----------
# A SQLite file stands in for Supabase's Postgres, and nothing reaches the network.


@pytest.fixture
def built_frontend(tmp_path):
    """A stand-in for frontend/dist."""
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text(
        '<!doctype html><html><head><title>Accountable</title></head><body><div id="root"></div>'
        '<script type="module" src="/assets/app.js"></script></body></html>',
        encoding="utf-8",
    )
    (dist / "assets" / "app.js").write_text("console.log('Accountable')", encoding="utf-8")
    return dist


@pytest.fixture
def team_database(tmp_path):
    """The URL of the database standing in for Supabase's."""
    return f"sqlite:///{tmp_path / 'team.db'}"


@pytest.fixture
def supabase_settings(team_database):
    from accountable.config import SupabaseSettings

    return SupabaseSettings(
        database_url=team_database,
        supabase_url="https://project.supabase.example",
        publishable_key="sb_publishable_sample",
    )


# An answer to a GET: its status, and its body as JSON.
Answer = tuple[int, bytes]


@pytest.fixture
def serve(monkeypatch) -> Iterator[Callable[[Callable[[str, Mapping[str, str]], Answer]], str]]:
    """Start a stand-in for one of Supabase's services on 127.0.0.1, so no test needs the internet:
    `url = serve(answer)`, where `answer(path, headers)` gives each GET's status and body (the
    headers' names in lower case)."""
    for name in ("http_proxy", "HTTP_PROXY", "all_proxy", "ALL_PROXY"):
        monkeypatch.delenv(name, raising=False)
    servers: list[ThreadingHTTPServer] = []

    def start(answer: Callable[[str, Mapping[str, str]], Answer]) -> str:
        class Handler(BaseHTTPRequestHandler):
            def do_GET(self) -> None:
                headers = {name.lower(): value for name, value in self.headers.items()}
                status, body = answer(self.path, headers)
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, format: str, *args: object) -> None:
                pass  # Keep the test output quiet.

        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.01}).start()
        servers.append(server)
        return f"http://127.0.0.1:{server.server_port}"

    yield start
    for server in servers:
        server.shutdown()
        server.server_close()


def unreachable_url() -> str:
    """An address on this computer where nothing answers."""
    with socket.socket() as closed:
        closed.bind(("127.0.0.1", 0))
        port = closed.getsockname()[1]
    return f"http://127.0.0.1:{port}"
