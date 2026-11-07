"""Tests du rendu Markdown du rapport."""
from __future__ import annotations

import time

from app.report import render_markdown


def _scan(findings: list[dict]) -> dict:
    return {
        "id": 7,
        "kind": "rls",
        "target": "https://atelier-demo.supabase.co",
        "created_at": int(time.time()),
        "status": "findings",
        "result": {"verdict": "open", "rows_read": 2},
        "findings": findings,
    }


def test_render_contains_target_scope_note_and_finding():
    md = render_markdown(_scan([
        {"severity": "high", "title": "Table `profiles` lisible", "detail": "2 lignes.", "proof": {"request": "GET /rest/v1/profiles", "response": "HTTP/1.1 200\n[]"}},
    ]))
    assert "https://atelier-demo.supabase.co" in md
    assert "scope.txt" in md
    assert "Table `profiles` lisible" in md
    assert "```http" in md


def test_findings_sorted_by_severity():
    md = render_markdown(_scan([
        {"severity": "info", "title": "info-item", "detail": "", "proof": None},
        {"severity": "critical", "title": "critical-item", "detail": "", "proof": None},
        {"severity": "medium", "title": "medium-item", "detail": "", "proof": None},
    ]))
    assert md.index("critical-item") < md.index("medium-item") < md.index("info-item")


def test_empty_findings_renders_honest_line():
    md = render_markdown(_scan([]))
    assert "Aucun finding" in md
