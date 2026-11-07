"""Tests de la sonde RLS/PostgREST — transport mocké, aucun réseau réel."""
from __future__ import annotations

import json

import httpx

from app.rls_check import rls_probe

ANON = "anon-key-de-test-0123456789"
URL = "https://atelier-demo.supabase.co"


def _transport(status: int, body: object) -> httpx.MockTransport:
    payload = body if isinstance(body, bytes) else json.dumps(body).encode()
    return httpx.MockTransport(lambda request: httpx.Response(status, content=payload))


def test_open_table_with_rows_is_high_finding():
    out = rls_probe(URL, ANON, "profiles", transport=_transport(200, [{"id": 1}, {"id": 2}]))
    assert out["verdict"] == "open"
    assert out["status"] == 200
    assert out["rows_read"] == 2
    assert out["finding"] is not None
    assert out["finding"]["severity"] == "high"
    assert "profiles" in out["finding"]["title"]
    assert "HTTP/1.1 200" in out["proof"]["response"]


def test_empty_rows_is_inconclusive_not_open():
    out = rls_probe(URL, ANON, "profiles", transport=_transport(200, []))
    assert out["verdict"] == "inconclusive"
    assert out["finding"] is None
    assert out["rows_read"] == 0


def test_403_is_blocked():
    out = rls_probe(URL, ANON, "profiles", transport=_transport(403, {"message": "permission denied"}))
    assert out["verdict"] == "blocked"
    assert out["finding"] is None


def test_401_is_blocked():
    out = rls_probe(URL, ANON, "profiles", transport=_transport(401, {"message": "invalid apikey"}))
    assert out["verdict"] == "blocked"


def test_404_is_not_found():
    out = rls_probe(URL, ANON, "nope_table", transport=_transport(404, {"message": "relation not found"}))
    assert out["verdict"] == "not_found"


def test_network_error_is_unreachable():
    def boom(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("dns KO", request=request)

    out = rls_probe(URL, ANON, "profiles", transport=httpx.MockTransport(boom))
    assert out["verdict"] == "unreachable"
    assert out["status"] is None
    assert "réseau KO" in out["proof"]["response"]


def test_request_proof_contains_method_and_path_not_key():
    out = rls_probe(URL, ANON, "profiles", transport=_transport(200, []))
    req = out["proof"]["request"]
    assert req.startswith("GET ")
    assert "/rest/v1/profiles" in req
    assert ANON not in req  # la clé ne doit jamais apparaître dans les preuves
