"""Signing in and people: shared code, since every area needs to know who's asking."""

from fastapi import FastAPI

from accountable.auth.routes import local_router, me_router
from accountable.auth.tokens import LocalTokens, Tokens


def install_sign_in(app: FastAPI, tokens: Tokens) -> None:
    """Keep the tokens on the app, add `GET /api/me`, and in local mode the sign-in route."""
    app.state.tokens = tokens
    app.include_router(me_router, prefix="/api")
    if isinstance(tokens, LocalTokens):
        app.include_router(local_router, prefix="/api")
