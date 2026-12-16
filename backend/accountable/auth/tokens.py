"""Sign-in tokens: where the backend learns who's asking, and the only place it learns it.

Two kinds, each with `person_from(token)`, which gives the Person or raises NotSignedIn:

- LocalTokens, local mode's: signed and checked here, with a key kept beside the local database.
  They don't expire, so a local session lasts until you sign out, through restarts.
- SupabaseTokens, Supabase mode's: checked against Supabase's published signing keys, which are
  fetched and kept, so requests don't wait on Supabase (decision 19).

Both carry the person as Supabase does: `sub`, `email` and `user_metadata.display_name`.

A token that can't be checked because of Supabase, rather than because of the token, raises
SignInUnavailable (503), never NotSignedIn (401), which would sign a real person out.
"""

import secrets
import threading
import time
from collections.abc import Callable
from pathlib import Path
from typing import Any

import jwt

from accountable.auth.people import Person
from accountable.errors import NotSignedIn, SignInUnavailable

AUDIENCE = "authenticated"
LOCAL_ISSUER = "accountable-local"
LOCAL_ALGORITHM = "HS256"
# Supabase signs with an asymmetric key (ES256 now; RS256 is its other choice). The shared
# secret (HS256) is refused: checking it would need the secret here.
SUPABASE_ALGORITHMS = ["ES256", "RS256"]
# Supabase's key list is kept for an hour. A token signed with a key it doesn't have (after
# Supabase rotates its keys) fetches it once more, but no more than once in this many seconds,
# so tokens with made-up key ids can't make every request wait on Supabase.
KEY_LIST_LIFESPAN = 3600
REFETCH_SECONDS = 10


def _person(claims: dict[str, Any]) -> Person:
    person_id, email = claims.get("sub"), claims.get("email")
    if not isinstance(person_id, str) or not person_id or not isinstance(email, str) or not email:
        raise NotSignedIn()
    metadata = claims.get("user_metadata")
    display_name = metadata.get("display_name") if isinstance(metadata, dict) else None
    return Person(
        id=person_id,
        email=email,
        display_name=display_name if isinstance(display_name, str) else None,
    )


def _key(path: Path) -> bytes:
    """The local signing key: 32 random bytes, made the first time and kept in the file after that."""
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        try:
            with path.open("xb") as file:
                file.write(secrets.token_bytes(32))
            path.chmod(0o600)
        except FileExistsError:
            pass  # Another process made it first: use theirs.
    return path.read_bytes()


class LocalTokens:
    def __init__(self, key_path: Path) -> None:
        self._key = _key(key_path)

    def sign(self, person: Person) -> str:
        claims = {
            "sub": person.id,
            "email": person.email,
            "user_metadata": {"display_name": person.display_name},
            "iss": LOCAL_ISSUER,
            "aud": AUDIENCE,
        }
        return jwt.encode(claims, self._key, algorithm=LOCAL_ALGORITHM)

    def person_from(self, token: str) -> Person:
        try:
            claims = jwt.decode(
                token,
                self._key,
                algorithms=[LOCAL_ALGORITHM],
                audience=AUDIENCE,
                issuer=LOCAL_ISSUER,
                options={"require": ["sub", "iss", "aud"]},
            )
        except jwt.PyJWTError:
            raise NotSignedIn() from None
        return _person(claims)


def key_list_at(url: str) -> jwt.PyJWKClient:
    """Supabase's published signing keys at this address, kept for an hour once fetched."""
    return jwt.PyJWKClient(url, lifespan=KEY_LIST_LIFESPAN, timeout=10)


def _key_id(token: str) -> str:
    """The id of the key the token says it's signed with, read before the signature is checked."""
    try:
        key_id = jwt.get_unverified_header(token).get("kid")
    except jwt.PyJWTError:
        raise NotSignedIn() from None
    if not isinstance(key_id, str) or not key_id:
        raise NotSignedIn()
    return key_id


class SupabaseTokens:
    def __init__(
        self,
        supabase_url: str,
        key_list: jwt.PyJWKClient | None = None,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._issuer = f"{supabase_url.rstrip('/')}/auth/v1"
        self._key_list = key_list or key_list_at(f"{self._issuer}/.well-known/jwks.json")
        self._clock = clock
        self._refetching = threading.Lock()
        self._refetched_at: float | None = None

    def person_from(self, token: str) -> Person:
        signing_key = self._signing_key(token)
        try:
            claims = jwt.decode(
                token,
                signing_key.key,
                algorithms=SUPABASE_ALGORITHMS,
                audience=AUDIENCE,
                issuer=self._issuer,
                options={"require": ["exp", "sub", "iss", "aud"]},
            )
        except jwt.PyJWTError:
            raise NotSignedIn() from None
        return _person(claims)

    def _signing_key(self, token: str) -> jwt.PyJWK:
        key_id = _key_id(token)
        key = self._find(key_id)
        if key is not None:
            return key
        with self._refetching:
            # Another request may have just fetched the list with this key in it.
            key = self._find(key_id)
            if key is not None:
                return key
            if not self._may_refetch():
                raise SignInUnavailable()  # Can't tell yet whether Supabase has this key.
            self._refetched_at = self._clock()
            key = self._find(key_id, refetch=True)
        if key is None:
            raise NotSignedIn()  # Supabase's own list, just fetched, doesn't have it.
        return key

    def _may_refetch(self) -> bool:
        last = self._refetched_at
        return last is None or self._clock() - last >= REFETCH_SECONDS

    def _find(self, key_id: str, *, refetch: bool = False) -> jwt.PyJWK | None:
        """The key with this id in Supabase's list: the kept one, unless `refetch`."""
        try:
            keys = self._key_list.get_signing_keys(refresh=refetch)
        except (jwt.PyJWKClientError, jwt.PyJWKSetError, ValueError):
            # Supabase can't be reached, or its answer isn't a list of keys (not JSON, not an
            # object, or no key that can be used).
            raise SignInUnavailable() from None
        return next((key for key in keys if key.key_id == key_id), None)


Tokens = LocalTokens | SupabaseTokens
