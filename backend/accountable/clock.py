"""Today and now, in the computer's local time.

Everything else asks these functions, so tests can fix the date.
Call them as ``clock.today()``, not ``from clock import today``, so a patch reaches every caller.
"""

from datetime import date, datetime


def today() -> date:
    return date.today()


def now() -> datetime:
    return datetime.now().replace(microsecond=0)
