"""Synthèse heuristique (hors-ligne) des findings — aucune dépendance externe.

Produit un dict {verdict, summary, priorities, mode} déterministe, utilisé :
  - en fallback quand aucun LLM n'est joignable (clé absente, timeout, 5xx) ;
  - comme validateur de référence dans les tests (zéro réseau).
"""
from __future__ import annotations

import json

_ORDER = {"critical": 0, "high": 1, "medium": 2, "low": 3, "info": 4, "pass": 5}


def _counts(findings: list[dict]) -> dict[str, int]:
    out = {"critical": 0, "high": 0, "medium": 0, "low": 0, "info": 0, "pass": 0}
    for f in findings:
        sev = str(f.get("severity", "info")).lower()
        out[sev] = out.get(sev, 0) + 1
    return out


def _verdict(c: dict[str, int]) -> str:
    if c["critical"]:
        return "critique"
    if c["high"]:
        return "majeur"
    if c["medium"]:
        return "modere"
    if c["low"] or c["info"]:
        return "faible"
    return "clean"


def synthesize_heuristic(findings: list[dict], *, target: str = "lab", kind: str = "jwt") -> dict:
    ordered = sorted(
        findings,
        key=lambda f: _ORDER.get(str(f.get("severity", "info")).lower(), 4),
    )
    c = _counts(findings)
    total = len(findings)
    verdict = _verdict(c)

    worst = ordered[0]["title"] if ordered else None
    with_proof = sum(1 for f in findings if f.get("proof"))

    parts = [
        f"Audit {kind.upper()} sur {target} — {total} finding(s) : "
        f"{c['critical']} critique(s), {c['high']} élevé(s), {c['medium']} moyen(s), "
        f"{c['low']} faible(s), {c['info']} info.",
    ]
    if worst:
        parts.append(f"Point d'entrée prioritaire : « {worst} ».")
    if with_proof:
        parts.append(f"{with_proof} finding(s) livré(s) avec preuve HTTP capturée.")
    parts.append("Synthèse heuristique hors-ligne — vérifiez la cible dans le lab avant de conclure en production.")

    return {
        "mode": "heuristic",
        "verdict": verdict,
        "summary": " ".join(parts),
        "priorities": [str(f.get("title", "")) for f in ordered[:5]],
        "counts": c,
    }


def synthesis_as_json(findings: list[dict], **kwargs) -> str:
    return json.dumps(synthesize_heuristic(findings, **kwargs), ensure_ascii=False, indent=2)
