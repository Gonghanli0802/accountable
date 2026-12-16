"""Signing in, and checking the token on every request (decision 19).

The Supabase tests sign tokens with EC keys made here, and Supabase's key list is a stand-in on
this computer, read by the same client Supabase mode uses, so nothing reaches Supabase.
"""

import dataclasses
import json
import re
import threading
import time
from collections.abc import Mapping
from concurrent.futures import ThreadPoolExecutor, wait
from dataclasses import dataclass, field

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm

from accountable.app import create_app, local_mode, supabase_mode
from accountable.auth.people import Person
from accountable.auth.teammates import TEAMMATES
from accountable.auth.tokens import REFETCH_SECONDS, LocalTokens, SupabaseTokens, key_list_at
from accountable.config import local_key_path
from conftest import NINA, Answer, bearer, unreachable_url

SUPABASE_URL = "https://project.supabase.example"
ISSUER = f"{SUPABASE_URL}/auth/v1"
SIGN_IN_TO_CONTINUE = {"errors": {"sign_in": "Sign in to continue"}}

# Made once for the module: making EC keys is the slow part.
KEY_A = ec.generate_private_key(ec.SECP256R1())
KEY_B = ec.generate_private_key(ec.SECP256R1())
STRANGER = ec.generate_private_key(ec.SECP256R1())

ADA = Person(
    id="5b1f6a3e-6f53-4c2e-9d0f-2b7a1e8c4d11", email="ada@example.com", display_name="Ada Byron"
)


def published(key, kid: str) -> dict:
    return {
        **ECAlgorithm.to_jwk(key.public_key(), as_dict=True),
        "kid": kid,
        "alg": "ES256",
        "use": "sig",
    }


@dataclass
class StandInKeyList:
    """Supabase's key list. `keys` can change, as when Supabase rotates them, and `body`, when
    set, is served in their place."""

    url: str = ""
    keys: list[dict] = field(default_factory=lambda: [published(KEY_A, "a")])
    body: bytes | None = None
    fetches: int = 0

    def answer(self, path: str, _headers: Mapping[str, str]) -> Answer:
        assert path == "/auth/v1/.well-known/jwks.json"
        self.fetches += 1
        return 200, self.body if self.body is not None else json.dumps({"keys": self.keys}).encode()


class Clock:
    """A clock that moves only when told to."""

    def __init__(self) -> None:
        self.seconds = 1000.0

    def __call__(self) -> float:
        return self.seconds


def supabase_token(key=KEY_A, kid="a", person: Person = ADA, **changes) -> str:
    claims = {
        "sub": person.id,
        "email": person.email,
        "user_metadata": {"display_name": person.display_name, "email_verified": True},
        "role": "authenticated",
        "aud": "authenticated",
        "iss": ISSUER,
        "iat": int(time.time()),
        "exp": int(time.time()) + 3600,
        **changes,
    }
    return jwt.encode(claims, key, algorithm="ES256", headers={"kid": kid})


@pytest.fixture
def key_list(serve) -> StandInKeyList:
    stand_in = StandInKeyList()
    stand_in.url = serve(stand_in.answer)
    return stand_in


@pytest.fixture
def clock() -> Clock:
    return Clock()


def web_app(supabase_settings, built_frontend, key_list_url: str, clock: Clock) -> TestClient:
    """Supabase mode's app, whose client reads the key list at this address."""
    tokens = SupabaseTokens(
        SUPABASE_URL,
        key_list=key_list_at(f"{key_list_url}/auth/v1/.well-known/jwks.json"),
        clock=clock,
    )
    mode = dataclasses.replace(supabase_mode(supabase_settings, {}, built_frontend), tokens=tokens)
    return TestClient(create_app(mode), base_url="http://localhost")


@pytest.fixture
def web(supabase_settings, built_frontend, key_list, clock):
    """Supabase mode's app, with the stand-in key list."""
    with web_app(supabase_settings, built_frontend, key_list.url, clock) as client:
        yield client


def as_bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


# ---------- refused ----------


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"Authorization": ""},
        {"Authorization": f"Basic {supabase_token()}"},
        {"Authorization": "Bearer"},
        {"Authorization": "Bearer not-a-token"},
        as_bearer(supabase_token(exp=int(time.time()) - 60)),  # expired
        as_bearer(
            supabase_token(key=STRANGER)
        ),  # badly signed: someone else's key, with our key id
        as_bearer(supabase_token(iss="https://other.supabase.example/auth/v1")),  # another project
        as_bearer(supabase_token(aud="anon")),  # the wrong audience
        as_bearer(
            jwt.encode(
                {
                    "sub": ADA.id,
                    "email": ADA.email,
                    "aud": "authenticated",
                    "iss": ISSUER,
                    "exp": int(time.time()) + 60,
                },
                "shared-secret-that-is-long-enough-for-hs256",
                algorithm="HS256",
                headers={"kid": "a"},
            )
        ),
        as_bearer(supabase_token(sub="")),
        as_bearer(supabase_token(email=None)),
    ],
)
def test_supabase_mode_refuses_a_request_without_a_good_token(web, headers):
    reply = web.get("/api/me", headers=headers)
    assert reply.status_code == 401
    assert reply.json() == SIGN_IN_TO_CONTINUE


def test_supabase_mode_refuses_a_local_token(web, tmp_path):
    local_token = LocalTokens(tmp_path / "local-session.key").sign(NINA)
    reply = web.get("/api/me", headers=as_bearer(local_token))
    assert reply.status_code == 401
    assert reply.json() == SIGN_IN_TO_CONTINUE


def test_local_mode_refuses_a_supabase_token(app):
    with TestClient(app, base_url="http://localhost") as client:
        reply = client.get("/api/me", headers=as_bearer(supabase_token()))
    assert reply.status_code == 401
    assert reply.json() == SIGN_IN_TO_CONTINUE


def test_local_mode_refuses_a_token_signed_with_another_key(app, tmp_path):
    other = LocalTokens(tmp_path / "elsewhere" / "local-session.key").sign(NINA)
    with TestClient(app, base_url="http://localhost") as client:
        assert client.get("/api/me", headers=as_bearer(other)).status_code == 401


def test_every_route_but_signing_in_refuses_a_request_with_no_token(app):
    """Generated from the app's routes (as its OpenAPI schema lists them), so a new route can't slip through."""
    routes = [
        (method.upper(), path)
        for path, operations in app.openapi()["paths"].items()
        for method in operations
    ]
    assert len(routes) > 25
    with TestClient(app, base_url="http://localhost") as client:
        for method, path in routes:
            reply = client.request(method, re.sub(r"\{[^}]+\}", "1", path), json={})
            if path == "/api/auth/sign-in":
                assert reply.status_code == 401
                assert reply.json() == {"errors": {"email": "Wrong email or password"}}
            else:
                assert reply.status_code == 401, f"{method} {path}"
                assert reply.json() == SIGN_IN_TO_CONTINUE, f"{method} {path}"


# ---------- accepted ----------


def test_supabase_mode_accepts_a_good_token_and_saves_the_person(web):
    reply = web.get("/api/me", headers=as_bearer(supabase_token()))
    assert reply.status_code == 200
    assert reply.json() == {
        "id": ADA.id,
        "name": "Ada Byron",
        "initials": "AB",
        "email": "ada@example.com",
        "time_zone": None,
    }


def test_the_key_list_is_fetched_once_and_kept(web, key_list):
    for _ in range(3):
        assert web.get("/api/me", headers=as_bearer(supabase_token())).status_code == 200
    assert key_list.fetches == 1


def test_a_key_rotated_seconds_after_the_last_fetch_is_accepted_after_one_more_fetch(
    web, key_list, clock
):
    assert web.get("/api/me", headers=as_bearer(supabase_token())).status_code == 200
    clock.seconds += 1
    key_list.keys.append(published(KEY_B, "b"))  # Supabase rotates its keys.
    rotated = as_bearer(supabase_token(key=KEY_B, kid="b"))
    assert web.get("/api/me", headers=rotated).status_code == 200
    assert web.get("/api/me", headers=rotated).status_code == 200
    assert key_list.fetches == 2


def test_an_unknown_key_soon_after_a_fetch_for_one_cant_be_checked_yet_and_later_is_refused(
    web, key_list, clock
):
    """Tokens with made-up key ids can't make every request wait on Supabase."""
    unknown = as_bearer(supabase_token(key=STRANGER, kid="c"))
    assert web.get("/api/me", headers=unknown).status_code == 401
    assert key_list.fetches == 2  # The list, then once more for the unknown key.

    clock.seconds += REFETCH_SECONDS - 1
    assert web.get("/api/me", headers=unknown).status_code == 503
    assert key_list.fetches == 2
    assert web.get("/api/me", headers=as_bearer(supabase_token())).status_code == 200

    clock.seconds += 1
    assert web.get("/api/me", headers=unknown).status_code == 401
    assert key_list.fetches == 3


def test_two_requests_at_once_with_a_rotated_key_fetch_the_list_once_and_both_get_in(serve, clock):
    fetching_again, carry_on = threading.Event(), threading.Event()
    key_list = StandInKeyList()

    def answer(path: str, headers: Mapping[str, str]) -> Answer:
        if key_list.fetches == 1:  # The fetch for the rotated key waits, so both are in flight.
            fetching_again.set()
            carry_on.wait(timeout=5)
        return key_list.answer(path, headers)

    url = serve(answer)
    tokens = SupabaseTokens(
        SUPABASE_URL, key_list=key_list_at(f"{url}/auth/v1/.well-known/jwks.json"), clock=clock
    )
    assert tokens.person_from(supabase_token()) == ADA
    key_list.keys.append(published(KEY_B, "b"))  # Supabase rotates its keys.
    rotated = supabase_token(key=KEY_B, kid="b")
    with ThreadPoolExecutor(max_workers=2) as requests:
        first = requests.submit(tokens.person_from, rotated)
        assert fetching_again.wait(timeout=5)
        second = requests.submit(tokens.person_from, rotated)
        finished, _ = wait([second], timeout=0.1)
        assert not finished  # It waits for the first one's fetch, rather than making its own.
        carry_on.set()
        assert first.result(timeout=5) == second.result(timeout=5) == ADA
    assert key_list.fetches == 2


def test_a_token_that_names_no_key_is_refused_without_asking_supabase(web, key_list):
    no_key_id = jwt.encode(
        {"sub": ADA.id, "email": ADA.email, "aud": "authenticated", "iss": ISSUER},
        KEY_A,
        algorithm="ES256",
    )
    assert web.get("/api/me", headers=as_bearer(no_key_id)).status_code == 401
    assert key_list.fetches == 0


@pytest.mark.parametrize(
    "body",
    [b'{"keys": []}', b"<html>Not here</html>", b"[]", b'{"keys": [{"kty": "nonsense"}]}'],
    ids=["no keys", "not JSON", "not an object", "no usable key"],
)
def test_a_key_list_that_cant_be_used_means_pages_cant_load_rather_than_sign_out(
    web, key_list, body
):
    key_list.body = body
    reply = web.get("/api/me", headers=as_bearer(supabase_token()))
    assert reply.status_code == 503

    key_list.body = None  # Supabase answers properly again.
    assert web.get("/api/me", headers=as_bearer(supabase_token())).status_code == 200


def test_when_supabase_cant_be_reached_for_its_keys_pages_cant_load_rather_than_sign_out(
    supabase_settings, built_frontend, clock
):
    with web_app(supabase_settings, built_frontend, unreachable_url(), clock) as client:
        assert client.get("/api/me", headers=as_bearer(supabase_token())).status_code == 503


def test_supabase_mode_fetches_its_keys_from_the_projects_key_list(monkeypatch):
    asked = []

    def fetch(client):
        asked.append(client.uri)
        return {"keys": [published(KEY_A, "a")]}

    monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", fetch)
    assert SupabaseTokens(SUPABASE_URL + "/").person_from(supabase_token()) == ADA
    assert asked == [f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json"]


def test_the_person_comes_from_the_token_never_from_the_request(client):
    sam = TEAMMATES[1]
    reply = client.post(
        f"/api/organizations?created_by={sam.id}&person={sam.id}",
        json={"name": "Lakeside", "created_by": sam.id, "added_by": "Sam Okoro", "by": sam.id},
        headers={"X-User-Id": sam.id, "X-Person": sam.email},
    )
    assert reply.status_code == 201
    assert reply.json()["added_by"] == "Nina Hart"


def test_me_gives_the_person_and_the_teams_time_zone(client, monkeypatch):
    assert client.get("/api/me").json() == {
        "id": NINA.id,
        "name": "Nina Hart",
        "initials": "NH",
        "email": "nina@example.com",
        "time_zone": None,
    }
    monkeypatch.setenv("ACCOUNTABLE_TIME_ZONE", "America/Toronto")
    assert client.get("/api/me").json()["time_zone"] == "America/Toronto"


def test_a_display_name_of_any_length_is_kept_in_full(app):
    """Supabase sets no limit on a display name, and it's saved on every request."""
    long_name = "Ada " + "L" * 996
    ada = dataclasses.replace(ADA, display_name=long_name)
    with TestClient(app, base_url="http://localhost", headers=bearer(ada)) as client:
        assert client.get("/api/me").json()["name"] == long_name
        added = client.post("/api/organizations", json={"name": "Lakeside"}).json()
    assert added["added_by"] == long_name


# ---------- local mode's sign-in ----------


@pytest.mark.parametrize("teammate", TEAMMATES, ids=lambda t: t.email)
def test_each_teammate_signs_in_with_the_sample_password(app, teammate):
    with TestClient(app, base_url="http://localhost") as client:
        reply = client.post(
            "/api/auth/sign-in", json={"email": teammate.email, "password": "sample-password"}
        )
        assert reply.status_code == 200
        me = client.get("/api/me", headers=as_bearer(reply.json()["token"])).json()
    assert (me["id"], me["email"]) == (teammate.id, teammate.email)


def test_casey_is_shown_by_the_part_of_the_email_before_the_at(app):
    with TestClient(app, base_url="http://localhost", headers=bearer(TEAMMATES[2])) as client:
        me = client.get("/api/me").json()
    assert (me["name"], me["initials"]) == ("casey", "C")


@pytest.mark.parametrize(
    "body",
    [
        {"email": "nina@example.com", "password": "wrong-password"},
        {"email": "nobody@example.com", "password": "sample-password"},
        {"email": "nina@example.com"},
        {"email": 5, "password": ["sample-password"]},
        ["nina@example.com", "sample-password"],
        None,
    ],
)
def test_a_wrong_password_and_an_unknown_email_get_the_same_message(app, body):
    with TestClient(app, base_url="http://localhost") as client:
        reply = client.post("/api/auth/sign-in", json=body)
    assert reply.status_code == 401
    assert reply.json() == {"errors": {"email": "Wrong email or password"}}


def test_signing_in_ignores_case_and_spaces_in_the_email(app):
    with TestClient(app, base_url="http://localhost") as client:
        reply = client.post(
            "/api/auth/sign-in", json={"email": " Nina@Example.com ", "password": "sample-password"}
        )
    assert reply.status_code == 200


def test_supabase_mode_has_no_sign_in_route(web):
    reply = web.post(
        "/api/auth/sign-in", json={"email": "nina@example.com", "password": "sample-password"}
    )
    assert reply.status_code == 404
    assert reply.headers["content-type"] == "application/json"


def test_a_local_token_still_works_after_a_restart(db_path):
    token = LocalTokens(local_key_path()).sign(NINA)
    assert LocalTokens(local_key_path()).person_from(token) == NINA
    with TestClient(create_app(local_mode()), base_url="http://localhost") as client:
        assert client.get("/api/me", headers=as_bearer(token)).status_code == 200
