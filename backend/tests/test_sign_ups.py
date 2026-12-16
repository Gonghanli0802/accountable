"""Supabase mode starts only when its project lets nobody sign up. A stand-in for Supabase Auth
answers on this computer, so no test needs the internet."""

import importlib
import json
import sys
from collections.abc import Mapping
from dataclasses import dataclass, field

import pytest

from accountable.auth.sign_ups import require_sign_ups_off
from accountable.config import SupabaseSettings
from conftest import Answer, unreachable_url

PUBLISHABLE_KEY = "sb_publishable_sample"


@dataclass
class StandInAuth:
    url: str = ""
    status: int = 200
    body: bytes = json.dumps({"disable_signup": True}).encode()
    requests: list[tuple[str, str | None]] = field(default_factory=list)

    def answers(self, settings: object) -> None:
        self.body = json.dumps(settings).encode()

    def answer(self, path: str, headers: Mapping[str, str]) -> Answer:
        self.requests.append((path, headers.get("apikey")))
        return self.status, self.body

    def settings(self) -> SupabaseSettings:
        return SupabaseSettings(
            database_url="sqlite://", supabase_url=self.url, publishable_key=PUBLISHABLE_KEY
        )


@pytest.fixture
def auth(serve) -> StandInAuth:
    stand_in = StandInAuth()
    stand_in.url = serve(stand_in.answer)
    return stand_in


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
    settings = SupabaseSettings(
        database_url="sqlite://", supabase_url=unreachable_url(), publishable_key=PUBLISHABLE_KEY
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
