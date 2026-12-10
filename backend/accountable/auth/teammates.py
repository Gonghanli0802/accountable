"""Local mode's three made-up teammates. They're fixed in code, the same on every computer, and
aren't anyone's real account, so the tests and anyone trying Accountable sign in with them."""

import hmac

from accountable.auth.people import Person

PASSWORD = "sample-password"

TEAMMATES = (
    Person(
        id="00000000-0000-4000-8000-000000000001",
        email="nina@example.com",
        display_name="Nina Hart",
    ),
    Person(
        id="00000000-0000-4000-8000-000000000002", email="sam@example.com", display_name="Sam Okoro"
    ),
    Person(id="00000000-0000-4000-8000-000000000003", email="casey@example.com"),
)


def check_password(email: str, password: str) -> Person | None:
    """The teammate with this email and password, or None. A wrong email and a wrong password look the same."""
    teammate = next((t for t in TEAMMATES if t.email == email.strip().lower()), None)
    right_password = hmac.compare_digest(password.encode(), PASSWORD.encode())
    return teammate if teammate is not None and right_password else None
