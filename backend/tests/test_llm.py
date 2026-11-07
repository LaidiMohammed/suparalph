"""Tests du wrapper LLM — zéro réseau (transport mocké), aucune clé réelle."""
from __future__ import annotations

import json

import httpx

from app import llm as llm_module
from app.llm import synthesize_with_llm

FINDINGS = [
    {"severity": "critical", "title": "alg none", "detail": "token non signé", "proof": None},
    {"severity": "high", "title": "kid injection", "detail": "chemin", "proof": None},
]

VALID = json.dumps(
    {
        "verdict": "critique",
        "summary": "Le jeton déclare alg=none : tout jeton forgé serait accepté. Remédiation immédiate requise sur la vérification de signature.",
        "priorities": ["alg none", "kid injection"],
    }
)


def _transport(handler):
    return httpx.MockTransport(handler)


def test_groq_success_returns_llm_groq(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-groq-key")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)

    def handler(request: httpx.Request) -> httpx.Response:
        assert "groq.com" in str(request.url)
        return httpx.Response(200, json={"choices": [{"message": {"content": VALID}}]})

    out = synthesize_with_llm(FINDINGS, transport=_transport(handler))
    assert out is not None
    assert out["mode"] == "llm-groq"
    assert out["verdict"] == "critique"
    assert "signature" in out["summary"]


def test_gemini_used_when_no_groq_key(monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    monkeypatch.setenv("GEMINI_API_KEY", "test-gemini-key")

    def handler(request: httpx.Request) -> httpx.Response:
        assert "generativelanguage.googleapis.com" in str(request.url)
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": VALID}]}}]})

    out = synthesize_with_llm(FINDINGS, transport=_transport(handler))
    assert out is not None
    assert out["mode"] == "llm-gemini"


def test_garbage_json_yields_none(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-groq-key")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"choices": [{"message": {"content": "désolé, pas de JSON aujourd'hui"}}]})

    assert synthesize_with_llm(FINDINGS, transport=_transport(handler)) is None


def test_http_500_then_retry_then_none(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-groq-key")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)
    calls = {"n": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["n"] += 1
        return httpx.Response(500, text="boom")

    assert synthesize_with_llm(FINDINGS, transport=_transport(handler)) is None
    assert calls["n"] == 2  # 2 tentatives, pas plus


def test_invalid_verdict_value_rejected(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-groq-key")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)

    bad = json.dumps({"verdict": "apocalyptique", "summary": "une phrase suffisamment longue pour passer le filtre.", "priorities": []})

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"choices": [{"message": {"content": bad}}]})

    assert synthesize_with_llm(FINDINGS, transport=_transport(handler)) is None


def test_short_summary_rejected(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-groq-key")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)

    short = json.dumps({"verdict": "critique", "summary": "oui", "priorities": []})

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"choices": [{"message": {"content": short}}]})

    assert synthesize_with_llm(FINDINGS, transport=_transport(handler)) is None


def test_no_keys_returns_none_without_network(monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)

    def boom(request: httpx.Request) -> httpx.Response:
        raise AssertionError("aucun appel réseau attendu sans clé")

    assert synthesize_with_llm(FINDINGS, transport=_transport(boom)) is None


def test_empty_findings_short_circuits(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-groq-key")

    def boom(request: httpx.Request) -> httpx.Response:
        raise AssertionError("aucun appel réseau attendu avec zéro finding")

    assert synthesize_with_llm([], transport=_transport(boom)) is None
