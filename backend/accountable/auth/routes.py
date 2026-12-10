"""Who's signed in, `GET /api/me`, and local mode's `POST /api/auth/sign-in`."""

from typing import Annotated, Any

from fastapi import APIRouter, Body, Depends, Header, Request
from pydantic import BaseModel

from accountable import clock
from accountable.auth import teammates
from accountable.auth.people import Person, save_person
from accountable.auth.tokens import LocalTokens, Tokens
from accountable.db import transaction
from accountable.errors import NotSignedIn


def _bearer_token(authorization: str | None) -> str:
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise NotSignedIn()
    return token.strip()


def signed_in(request: Request, authorization: Annotated[str | None, Header()] = None) -> Person:
    """The person the request's token names, saved so records they add can show their name.

    The person comes from the token alone, never from the body, the query or another header.
    """
    tokens: Tokens = request.app.state.tokens
    person = tokens.person_from(_bearer_token(authorization))
    with transaction() as conn:
        save_person(conn, person)
    return person


SignedIn = Annotated[Person, Depends(signed_in)]


class MeOut(BaseModel):
    id: str
    name: str
    initials: str
    email: str
    time_zone: str | None


class TokenOut(BaseModel):
    token: str


me_router = APIRouter()


@me_router.get("/me", response_model=MeOut)
def me(person: SignedIn) -> dict:
    return {
        "id": person.id,
        "name": person.name,
        "initials": person.initials,
        "email": person.email,
        "time_zone": clock.time_zone_name(),
    }


local_router = APIRouter()


@local_router.post("/auth/sign-in", response_model=TokenOut)
def sign_in(request: Request, payload: Annotated[Any, Body()] = None) -> dict:
    """Local mode only: a made-up teammate signs in. Supabase mode's browser signs in with Supabase."""
    fields = payload if isinstance(payload, dict) else {}
    email, password = fields.get("email"), fields.get("password")
    teammate = (
        teammates.check_password(email, password)
        if isinstance(email, str) and isinstance(password, str)
        else None
    )
    if teammate is None:
        raise NotSignedIn("email", "Wrong email or password")
    tokens: LocalTokens = request.app.state.tokens
    return {"token": tokens.sign(teammate)}
