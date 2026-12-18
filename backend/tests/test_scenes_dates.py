"""Scenes pairing must only offer events that run on the reservation date."""

from __future__ import annotations

from datetime import date

import pytest

from mcp_client.scenes_tools import runs_on


@pytest.mark.parametrize(
    ("label", "expected"),
    [
        ("Sat, 19 Dec", True),
        ("Thu, 31 Dec", False),
        ("Fri, 18 Dec onwards", True),
        ("Sun, 20 Dec onwards", False),
        ("", None),
        ("Coming soon", None),
    ],
)
def test_runs_on_reservation_date(label: str, expected: bool | None) -> None:
    assert runs_on(label, date(2026, 12, 19)) is expected


def test_onwards_event_from_late_december_runs_in_january() -> None:
    assert runs_on("Mon, 28 Dec onwards", date(2027, 1, 5)) is True
