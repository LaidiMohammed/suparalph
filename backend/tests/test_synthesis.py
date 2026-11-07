"""Tests de la synthèse heuristique (hors-ligne, déterministe)."""
from __future__ import annotations

from app.synthesis import synthesize_heuristic


def _f(sev: str, title: str = "finding") -> dict:
    return {"severity": sev, "title": f"{title}-{sev}", "detail": "", "proof": None}


def test_critical_finding_forces_critique_verdict():
    out = synthesize_heuristic([_f("high"), _f("critical")], target="lab", kind="jwt")
    assert out["verdict"] == "critique"
    assert out["mode"] == "heuristic"
    assert out["priorities"][0].endswith("-critical")
    assert out["counts"]["critical"] == 1 and out["counts"]["high"] == 1


def test_high_only_is_majeur():
    out = synthesize_heuristic([_f("high"), _f("medium")])
    assert out["verdict"] == "majeur"


def test_medium_only_is_modere():
    out = synthesize_heuristic([_f("medium"), _f("low")])
    assert out["verdict"] == "modere"


def test_low_only_is_faible():
    out = synthesize_heuristic([_f("low")])
    assert out["verdict"] == "faible"


def test_empty_findings_is_clean():
    out = synthesize_heuristic([])
    assert out["verdict"] == "clean"
    assert out["priorities"] == []
    assert "0 finding(s)" in out["summary"]


def test_summary_mentions_target_and_heuristic_mode():
    out = synthesize_heuristic([_f("critical")], target="supabase-lab-x", kind="rls")
    assert "supabase-lab-x" in out["summary"]
    assert "RLS" in out["summary"]
    assert "heuristique" in out["summary"].lower()


def test_proof_presence_is_counted_in_summary():
    findings = [_f("high"), {"severity": "high", "title": "avec-preuve", "detail": "", "proof": {"request": "GET", "response": "HTTP/1.1 200"}}]
    out = synthesize_heuristic(findings)
    assert "preuve HTTP" in out["summary"]
