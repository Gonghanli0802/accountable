"""Today and now on the team's clock (decision 18), and on the computer's without the setting."""

from datetime import UTC, date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import pytest

from accountable import clock
from accountable.crm import dashboard

TORONTO = ZoneInfo("America/Toronto")

# The real functions, kept before conftest fixes the clock for every test.
real_now, real_today = clock.now, clock.today


@pytest.fixture
def real_clock(monkeypatch):
    monkeypatch.setattr(clock, "now", real_now)
    monkeypatch.setattr(clock, "today", real_today)


def utc(*parts: int) -> datetime:
    return datetime(*parts, tzinfo=UTC)


def test_2330_in_toronto_is_still_today_there_when_its_already_tomorrow_in_utc():
    instant = utc(2026, 12, 11, 4, 30)  # 23:30 on 10 Dec in Toronto (EST, UTC-5)
    assert clock.clock_time(instant, TORONTO) == datetime(2026, 12, 10, 23, 30)
    assert clock.clock_time(instant, ZoneInfo("UTC")).date() == date(2026, 12, 11)


def test_this_month_at_the_end_of_a_month_is_still_the_old_month_in_toronto(conn):
    instant = utc(2026, 2, 1, 4, 30)  # 23:30 on 31 Jan in Toronto
    today = clock.clock_time(instant, TORONTO).date()
    assert today == date(2026, 1, 31)
    won = [
        {"stage": "won", "value": 100, "probability": 100, "close_date": date(2026, 1, 31)},
        {"stage": "won", "value": 7, "probability": 100, "close_date": date(2026, 2, 1)},
    ]
    assert dashboard.figures(conn, today, won)["revenue_won_this_month"] == 100


@pytest.mark.parametrize(
    ("instant", "expected"),
    [
        # Clocks go forward at 02:00 on 8 Mar 2026: 01:59 EST is followed by 03:00 EDT.
        (utc(2026, 3, 8, 6, 59), datetime(2026, 3, 8, 1, 59)),
        (utc(2026, 3, 8, 7, 0), datetime(2026, 3, 8, 3, 0)),
        # Clocks go back at 02:00 on 1 Nov 2026: 01:30 comes twice, an hour apart.
        (utc(2026, 11, 1, 5, 30), datetime(2026, 11, 1, 1, 30)),
        (utc(2026, 11, 1, 6, 30), datetime(2026, 11, 1, 1, 30)),
        (utc(2026, 11, 1, 7, 30), datetime(2026, 11, 1, 2, 30)),
    ],
)
def test_daylight_saving_time_starts_and_ends(instant, expected):
    assert clock.clock_time(instant, TORONTO) == expected


def test_the_setting_picks_the_zone(real_clock, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TIME_ZONE", "America/Toronto")
    assert clock.time_zone_name() == "America/Toronto"
    assert clock.team_zone() == TORONTO
    expected = datetime.now(TORONTO).replace(tzinfo=None)
    assert abs(clock.now() - expected) < timedelta(seconds=2)
    assert clock.today() == clock.now().date()


def test_without_the_setting_its_the_computers_clock(real_clock, monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_TIME_ZONE", raising=False)
    assert clock.time_zone_name() is None
    assert clock.team_zone() is None
    assert abs(clock.now() - datetime.now()) < timedelta(seconds=2)
    assert clock.now().microsecond == 0
    assert clock.today() == date.today()


def test_a_time_sent_with_an_offset_becomes_the_teams_clock_time(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TIME_ZONE", "America/Toronto")
    sent = datetime(2026, 12, 10, 14, 30, 15, 123, tzinfo=timezone(timedelta(hours=1)))  # Paris
    assert clock.to_team_time(sent) == datetime(2026, 12, 10, 8, 30, 15)
    # A time without an offset is already a clock time, and is kept.
    assert clock.to_team_time(datetime(2026, 12, 10, 14, 30, 5, 9)) == datetime(
        2026, 12, 10, 14, 30, 5
    )
