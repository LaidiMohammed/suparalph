"""Tests de l'analyzer JWT — 100% local, aucun réseau."""
from __future__ import annotations

import base64
import json
import time

import jwt
import pytest

from app.jwt_check import analyze_jwt


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _none_token(payload: dict) -> str:
    header = _b64url(json.dumps({"alg": "none", "typ": "JWT"}).encode())
    body = _b64url(json.dumps(payload).encode())
    return f"{header}.{body}."


def _hs(payload: dict, secret: str, headers: dict | None = None) -> str:
    return jwt.encode(payload, secret, algorithm="HS256", headers=headers)


def test_invalid_format_three_segments_required():
    out = analyze_jwt("not.a.token.with.too.many.dots.and.more")
    assert out["valid_format"] is False
    assert any(i["severity"] == "high" for i in out["issues"])


def test_malformed_segment_is_flagged():
    out = analyze_jwt("!!!.@@@.###")
    assert out["valid_format"] is False


def test_none_alg_is_critical():
    token = _none_token({"sub": "123", "exp": int(time.time()) + 3600})
    out = analyze_jwt(token)
    assert out["valid_format"] is True
    titles = [i["title"] for i in out["issues"]]
    assert any("none" in t.lower() for t in titles)
    assert any(i["severity"] == "critical" for i in out["issues"])


def test_missing_exp_is_high():
    token = _hs({"sub": "abc"}, "a-strong-and-unknown-secret-value-xx")
    out = analyze_jwt(token)
    assert any(i["title"] == "Aucune expiration (exp)" for i in out["issues"])


def test_expired_token_is_flagged_medium():
    token = _hs({"sub": "abc", "exp": int(time.time()) - 3600}, "a-strong-and-unknown-secret-value-xx")
    out = analyze_jwt(token)
    assert any(i["title"] == "Jeton expiré" for i in out["issues"])


def test_kid_injection_is_flagged_high():
    token = _hs({"sub": "abc", "exp": int(time.time()) + 3600}, "whatever-secret-123", headers={"kid": "../../etc/passwd"})
    out = analyze_jwt(token)
    assert any(i["title"] == "Paramètre kid suspect" for i in out["issues"])


def test_weak_secret_from_dictionary_is_critical():
    token = _hs({"sub": "abc", "exp": int(time.time()) + 3600}, "secret")
    out = analyze_jwt(token)
    assert any(i["title"] == "Signature vérifiée avec un secret faible" for i in out["issues"])
    assert out["signature_verified"] is True


def test_strong_secret_passes_silent():
    token = _hs({"sub": "abc", "exp": int(time.time()) + 3600}, "g9sA!inZx77pQw92$vLmNoR5uV77pQw92")
    out = analyze_jwt(token)
    assert not any(i["severity"] == "critical" for i in out["issues"])


def test_explicit_secret_verify_ok():
    token = _hs({"sub": "abc", "exp": int(time.time()) + 3600}, "my-secret-value")
    out = analyze_jwt(token, secret="my-secret-value")
    assert out["signature_verified"] is True


def test_explicit_secret_verify_ko_is_critical():
    token = _hs({"sub": "abc", "exp": int(time.time()) + 3600}, "my-secret-value")
    out = analyze_jwt(token, secret="different-secret")
    assert out["signature_verified"] is False
    assert any(i["title"] == "Signature HS invalide" for i in out["issues"])


def test_bearer_prefix_is_stripped():
    token = _hs({"sub": "abc", "exp": int(time.time()) + 3600}, "s3cret-value-xx")
    out = analyze_jwt(f"Bearer {token}")
    assert out["valid_format"] is True


def test_payload_and_header_are_returned_for_session_display():
    token = _hs({"sub": "abc123", "role": "authenticated", "exp": int(time.time()) + 3600}, "some-secret-xyz")
    out = analyze_jwt(token)
    assert out["header"]["alg"] == "HS256"
    assert out["payload"]["sub"] == "abc123"
