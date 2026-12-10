"""Sign-in tokens: where the backend learns who's asking, and the only place it learns it.

Two kinds, each with `person_from(token)`, which gives the Person or raises NotSignedIn:

- LocalTokens, local mode's: signed and checked here, with a key kept beside the local database.
  They don't expire, so a local session lasts until you sign out, through restarts.
- SupabaseTokens, Supabase mode's: checked against Supabase's published signing keys, which are
  fetched and kept, so requests don't wait on Supabase (decision 19).

Both carry the person as Supabase does: `sub`, `email` and `user_metadata.display_name`.
"""

import secrets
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


class SupabaseTokens:
    def __init__(self, supabase_url: str, key_set: jwt.PyJWKClient | None = None) -> None:
        self._issuer = f"{supabase_url.rstrip('/')}/auth/v1"
        # The key list is kept for an hour. A token signed with a key it doesn't know (after
        # Supabase rotates its keys) fetches the list once more.
        self._key_set = key_set or jwt.PyJWKClient(
            f"{self._issuer}/.well-known/jwks.json", lifespan=3600, timeout=10
        )

    def person_from(self, token: str) -> Person:
        try:
            signing_key = self._key_set.get_signing_key_from_jwt(token)
            claims = jwt.decode(
                token,
                signing_key.key,
                algorithms=SUPABASE_ALGORITHMS,
                audience=AUDIENCE,
                issuer=self._issuer,
                options={"require": ["exp", "sub", "iss", "aud"]},
            )
        except jwt.PyJWKClientConnectionError:
            raise SignInUnavailable() from None
        except jwt.PyJWTError:
            raise NotSignedIn() from None
        return _person(claims)


Tokens = LocalTokens | SupabaseTokens
