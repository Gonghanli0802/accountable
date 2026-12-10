"""Today and now, on the team's clock (decision 18).

With ACCOUNTABLE_TIME_ZONE set (Render sets America/Toronto), today and now are the date and
clock time in that zone, whatever zone the server runs in. Without it, as with `npm run dev`
and the tests, they're the computer's own. Times are kept without a zone, as clock times.

Everything else asks these functions, so tests can fix the date.
Call them as ``clock.today()``, not ``from clock import today``, so a patch reaches every caller.
"""

import os
from datetime import UTC, date, datetime
from functools import cache
from zoneinfo import ZoneInfo

TIME_ZONE_SETTING = "ACCOUNTABLE_TIME_ZONE"


def time_zone_name() -> str | None:
    """The team's time zone, such as "America/Toronto", or None without the setting."""
    return os.environ.get(TIME_ZONE_SETTING, "").strip() or None


@cache
def _zone(name: str) -> ZoneInfo:
    return ZoneInfo(name)


def team_zone() -> ZoneInfo | None:
    """The team's zone. An unknown name raises ZoneInfoNotFoundError."""
    name = time_zone_name()
    return _zone(name) if name else None


def clock_time(instant: datetime, zone: ZoneInfo | None) -> datetime:
    """What a clock in the zone (or the computer's, with none) shows at an instant, without a zone."""
    return instant.astimezone(zone).replace(tzinfo=None, microsecond=0)


def now() -> datetime:
    return clock_time(datetime.now(UTC), team_zone())


def today() -> date:
    return clock_time(datetime.now(UTC), team_zone()).date()


def to_team_time(value: datetime) -> datetime:
    """A time from a request: one with an offset becomes the team's clock time; one without is one already."""
    if value.tzinfo is None:
        return value.replace(microsecond=0)
    return clock_time(value, team_zone())
