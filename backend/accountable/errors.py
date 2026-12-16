"""Errors every area shares, and the handlers that turn them into replies.

Every 401 and 422 has the same shape: {"errors": {"field": "message"}}.
"""

from collections.abc import Iterable, Mapping
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ValidationError


class NotSignedIn(Exception):
    """401: no valid token, or (local mode's sign-in) a wrong email or password."""

    def __init__(self, field: str = "sign_in", message: str = "Sign in to continue") -> None:
        super().__init__(message)
        self.errors = {field: message}


class SignInUnavailable(Exception):
    """503: Supabase's signing keys couldn't be fetched or used, so a token can't be checked yet.

    Not a 401, which would send everyone to the sign-in screen while their sessions are fine.
    """


class NotFound(Exception):
    """404: the record doesn't exist."""

    def __init__(self, message: str = "Not found") -> None:
        super().__init__(message)
        self.message = message


class RuleBroken(Exception):
    """409: the request breaks a rule, such as deleting a stage change."""

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class FieldErrors(Exception):
    """422: one or more fields failed a check. Each message is written for people."""

    def __init__(self, errors: dict[str, str]) -> None:
        super().__init__(errors)
        self.errors = errors


# Messages for Pydantic's own checks. Our validators raise messages written for people directly.
_MESSAGES = {
    "missing": "This is required",
    "int_parsing": "Enter a whole number",
    "int_type": "Enter a whole number",
    "int_from_float": "Enter a whole number",
    "date_parsing": "Enter a valid date",
    "date_from_datetime_parsing": "Enter a valid date",
    "date_from_datetime_inexact": "Enter a valid date",
    "date_type": "Enter a valid date",
    "datetime_parsing": "Enter a valid date and time",
    "datetime_from_date_parsing": "Enter a valid date and time",
    "datetime_type": "Enter a valid date and time",
    "string_type": "Enter text",
    "bool_parsing": "Choose yes or no",
    "bool_type": "Choose yes or no",
    "model_attributes_type": "Send the fields as a JSON object",
    "dict_type": "Send the fields as a JSON object",
}


def field_messages(errors: Iterable[Mapping[str, Any]]) -> dict[str, str]:
    """Turn Pydantic's error list into {"field": "message"}, keeping the first message for each field."""
    result: dict[str, str] = {}
    for error in errors:
        location = [
            part
            for part in error.get("loc", ())
            if isinstance(part, str) and part not in ("body", "query", "path")
        ]
        field = location[0] if location else "request"
        message = _MESSAGES.get(error["type"], error["msg"])
        result.setdefault(field, message)
    return result


def validate[M: BaseModel](model: type[M], data: object) -> M:
    """Check data against a model, raising FieldErrors with a message for each field."""
    try:
        return model.model_validate(data)
    except ValidationError as error:
        raise FieldErrors(field_messages(error.errors())) from None


def install_handlers(app: FastAPI) -> None:
    @app.exception_handler(NotSignedIn)
    async def not_signed_in(_request: Request, error: NotSignedIn) -> JSONResponse:
        return JSONResponse(
            {"errors": error.errors}, status_code=401, headers={"WWW-Authenticate": "Bearer"}
        )

    @app.exception_handler(SignInUnavailable)
    async def sign_in_unavailable(_request: Request, _error: SignInUnavailable) -> JSONResponse:
        return JSONResponse({"detail": "Couldn't reach Supabase"}, status_code=503)

    @app.exception_handler(NotFound)
    async def not_found(_request: Request, error: NotFound) -> JSONResponse:
        return JSONResponse({"detail": error.message}, status_code=404)

    @app.exception_handler(RuleBroken)
    async def rule_broken(_request: Request, error: RuleBroken) -> JSONResponse:
        return JSONResponse({"detail": error.message}, status_code=409)

    @app.exception_handler(FieldErrors)
    async def field_errors(_request: Request, error: FieldErrors) -> JSONResponse:
        return JSONResponse({"errors": error.errors}, status_code=422)

    @app.exception_handler(RequestValidationError)
    async def request_invalid(_request: Request, error: RequestValidationError) -> JSONResponse:
        return JSONResponse({"errors": field_messages(list(error.errors()))}, status_code=422)
