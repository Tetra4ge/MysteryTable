"""Swiggy Dineout & Scenes MCP connector package."""

from mcp_client.dineout_tools import (
    CandidateEnrichment,
    fetch_candidates_slots_and_details,
    fetch_candidates_slots_and_offers,
    get_available_slots,
    get_restaurant_details,
    search_restaurants_dineout,
)
from mcp_client.scenes_tools import discover_nearby_events
from mcp_client.swiggy_connector import McpServerName, SwiggyMcpConnector

__all__ = [
    "CandidateEnrichment",
    "McpServerName",
    "SwiggyMcpConnector",
    "discover_nearby_events",
    "fetch_candidates_slots_and_details",
    "fetch_candidates_slots_and_offers",
    "get_available_slots",
    "get_restaurant_details",
    "search_restaurants_dineout",
]
