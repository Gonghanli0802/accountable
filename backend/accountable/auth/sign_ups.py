"""Supabase mode starts only when its project lets nobody sign up.

The backend accepts any token the project signs. If the project let people sign up, anyone with
the publishable key, which is in the page, could make an account and get into the team's data.
People are added in Supabase's dashboard, which works with sign-ups off.
"""

import json
import urllib.request

from accountable.config import SupabaseSettings

TURN_OFF = (
    'Turn off "Allow new users to sign up" in Supabase\'s dashboard, '
    "under Authentication, Sign In / Providers."
)


def auth_settings(settings: SupabaseSettings) -> object:
    """Supabase Auth's public settings, which anyone holding the publishable key can read."""
    request = urllib.request.Request(
        f"{settings.supabase_url}/auth/v1/settings",
        headers={"apikey": settings.publishable_key},
    )
    with urllib.request.urlopen(request, timeout=10) as reply:
        return json.load(reply)


def require_sign_ups_off(settings: SupabaseSettings) -> None:
    """Stop at start unless the project says sign-ups are off."""
    try:
        answer = auth_settings(settings)
    except (OSError, ValueError) as error:
        raise SystemExit(
            "Accountable can't start in Supabase mode: it couldn't ask Supabase whether "
            f"sign-ups are off ({error}). Check SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY."
        ) from None
    if not isinstance(answer, dict) or answer.get("disable_signup") is not True:
        raise SystemExit(
            "Accountable can't start in Supabase mode: the Supabase project lets anyone sign up, "
            f"which would let a stranger into the team's data. {TURN_OFF}"
        )
