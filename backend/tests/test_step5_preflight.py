"""Unit tests for Phase 0 Step 5 MCP discovery probe & snapshot validation."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from mcp_client.preflight import (
    _extract_restaurant_ids,
    _map_args_from_schema,
    build_auth_headers,
    extract_tool_payload,
    probe_mcp_server,
    validate_snapshots,
)


def test_build_auth_headers_handles_prefix_and_empty() -> None:
    assert build_auth_headers("") == {}
    assert build_auth_headers("   ") == {}
    assert build_auth_headers("tok_123") == {"Authorization": "Bearer tok_123"}
    assert build_auth_headers("Bearer tok_123") == {"Authorization": "Bearer tok_123"}


def test_extract_tool_payload_parses_text_json() -> None:
    fake_result = SimpleNamespace(
        structured_content=None,
        content=[SimpleNamespace(text='{"restaurants": [{"id": "v1"}]}')],
    )
    assert extract_tool_payload(fake_result) == {"restaurants": [{"id": "v1"}]}


def test_map_args_from_schema_resolves_aliases() -> None:
    fake_tool = SimpleNamespace(
        input_schema={
            "type": "object",
            "properties": {
                "latitude": {"type": "number"},
                "longitude": {"type": "number"},
                "radiusKm": {"type": "number"},
            },
        }
    )
    mapped = _map_args_from_schema(
        fake_tool,
        {"lat": 12.93, "lng": 77.62, "radius_km": 5.0},
    )
    assert mapped == {"latitude": 12.93, "longitude": 77.62, "radiusKm": 5.0}


def test_extract_restaurant_ids_defensive() -> None:
    payload = {
        "restaurants": [
            {"venue_id": "v1"},
            {"restaurant_id": "v2"},
            {"id": 303},
        ]
    }
    assert _extract_restaurant_ids(payload, limit=2) == ["v1", "v2"]


@pytest.mark.asyncio
async def test_probe_mcp_server_connected_with_mock_session() -> None:
    mock_session = MagicMock()
    mock_session.list_tools = AsyncMock(
        return_value=SimpleNamespace(
            tools=[
                SimpleNamespace(
                    name="search_restaurants_dineout",
                    description="Search dineout",
                    input_schema={"type": "object"},
                ),
                SimpleNamespace(
                    name="get_available_slots",
                    description="Get slots",
                    input_schema={"type": "object"},
                ),
            ]
        )
    )

    class FakeSessionCtx:
        async def __aenter__(self):
            return mock_session

        async def __aexit__(self, *args):
            return False

    with patch("mcp_client.preflight.open_mcp_session", return_value=FakeSessionCtx()):
        report = await probe_mcp_server(
            server_name="swiggy-dineout",
            url="https://mcp.swiggy.com/dineout",
            transport="streamable_http",
            auth_token="tok_abc",
        )

    assert report["status"] == "connected"
    assert report["tool_count"] == 2
    assert report["missing_expected_tools"] == []


def test_validate_seed_snapshots_present_and_valid() -> None:
    summary = validate_snapshots()
    assert summary["status"] == "ok"
    names = {item["file"] for item in summary["files"]}
    assert "dineout_blr_koramangala.json" in names
    assert "scenes_blr_koramangala.json" in names
    assert "dineout_cbe_peelamedu.json" in names
    assert "scenes_cbe_peelamedu.json" in names
    assert "dineout_cbe_rspuram.json" in names
    assert "scenes_cbe_rspuram.json" in names
    assert "dineout_erd_broughroad.json" in names
    assert "scenes_erd_broughroad.json" in names
