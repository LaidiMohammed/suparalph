"""Rapport Markdown à partir d'un scan persisté."""
from __future__ import annotations

import json
import time

_SEVERITY_ORDER = {"critical": 0, "high": 1, "medium": 2, "low": 3, "info": 4}


def render_markdown(scan: dict) -> str:
    ts = time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime(scan["created_at"]))
    lines: list[str] = [
        "# SupaRalph — Rapport d'audit",
        "",
        f"- **Type** : {scan['kind'].upper()}",
        f"- **Cible** : `{scan['target']}`",
        f"- **Date** : {ts}",
        f"- **Statut** : {scan['status']}",
        "",
        "> Périmètre : cette cible est déclarée dans `scope.txt` et auditée avec une autorisation écrite. "
        "Aucune donnée n'a été modifiée sans accord explicite (canaris réversibles uniquement).",
        "",
        "## Findings",
        "",
    ]
    findings = sorted(
        scan.get("findings", []),
        key=lambda f: _SEVERITY_ORDER.get(str(f.get("severity", "info")).lower(), 4),
    )
    if not findings:
        lines += ["_Aucun finding — sous réserve des limites de l'audit._", ""]
    for i, f in enumerate(findings, 1):
        lines.append(f"### {i}. [{str(f['severity']).upper()}] {f['title']}")
        lines.append("")
        lines.append(str(f["detail"]))
        lines.append("")
        proof = f.get("proof")
        if proof:
            lines.append("**Preuve HTTP**")
            lines.append("")
            lines.append("```http")
            lines.append(str(proof.get("request", "")))
            lines.append("")
            lines.append(str(proof.get("response", "")))
            lines.append("```")
            lines.append("")

    result = scan.get("result") or {}
    if result:
        lines += [
            "## Données brutes",
            "",
            "```json",
            json.dumps(result, ensure_ascii=False, indent=2),
            "```",
            "",
        ]
    return "\n".join(lines)
