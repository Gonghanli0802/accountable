"""Positions within pipeline columns."""

import pytest

from accountable.crm import deals
from conftest import BY


def column(conn, stage):
    """[(name, position)] for a column, in order."""
    return [
        (d["name"], d["position"])
        for d in sorted(deals.list_all(conn), key=lambda d: d["position"])
        if d["stage"] == stage
    ]


def names(conn, stage):
    return [name for name, _ in column(conn, stage)]


def assert_tidy(conn, *stages):
    for stage in stages:
        assert [position for _, position in column(conn, stage)] == list(
            range(len(column(conn, stage)))
        )


@pytest.fixture
def board(conn, make):
    """Demo: A, B, C (top to bottom). Pilot & Results: X, Y."""
    contact = make.contact()
    for name in ["C", "B", "A"]:  # each new deal goes to the top
        make.deal(contact, name=name, stage="demo")
    for name in ["Y", "X"]:
        make.deal(contact, name=name, stage="pilot_results")
    ids = {d["name"]: d["id"] for d in deals.list_all(conn)}
    return ids


def test_a_new_deal_goes_to_the_top(conn, board):
    assert names(conn, "demo") == ["A", "B", "C"]
    assert names(conn, "pilot_results") == ["X", "Y"]
    assert_tidy(conn, "demo", "pilot_results")


@pytest.mark.parametrize(
    ("index", "expected"),
    [(0, ["B", "X", "Y"]), (1, ["X", "B", "Y"]), (2, ["X", "Y", "B"]), (99, ["X", "Y", "B"])],
    ids=["top", "middle", "bottom", "past the end"],
)
def test_moving_to_another_column(conn, board, index, expected):
    moved = deals.move(conn, board["B"], {"stage": "pilot_results", "index": index}, by=BY)
    assert names(conn, "pilot_results") == expected
    assert names(conn, "demo") == ["A", "C"]
    assert moved["position"] == expected.index("B")
    assert_tidy(conn, "demo", "pilot_results")


@pytest.mark.parametrize(
    ("name", "index", "expected"),
    [
        ("C", 0, ["C", "A", "B"]),
        ("A", 1, ["B", "A", "C"]),
        ("A", 2, ["B", "C", "A"]),
        ("B", 0, ["B", "A", "C"]),
        ("A", 99, ["B", "C", "A"]),
    ],
    ids=["bottom to top", "top to middle", "top to bottom", "middle to top", "past the end"],
)
def test_moving_within_the_same_column(conn, board, name, index, expected):
    deals.move(conn, board[name], {"stage": "demo", "index": index}, by=BY)
    assert names(conn, "demo") == expected
    assert_tidy(conn, "demo")


def test_moving_into_an_empty_column(conn, board):
    moved = deals.move(conn, board["A"], {"stage": "won", "index": 3}, by=BY)
    assert names(conn, "won") == ["A"]
    assert moved["position"] == 0
    assert_tidy(conn, "demo", "won")


def test_a_negative_index_means_the_top(conn, board):
    deals.move(conn, board["C"], {"stage": "demo", "index": -2}, by=BY)
    assert names(conn, "demo") == ["C", "A", "B"]
