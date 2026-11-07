"""SupaRalph — API d'audit (Milestone 2).

Démarrage :
    uvicorn app.main:app --reload --port 8000

Périmètre : scope.txt (SCOPE_FILE) est appliqué AVANT la moindre requête réseau.
La clé anon / les tokens restent en mémoire de requête, ne sont jamais persistés.
"""
from __future__ import annotations

import time

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from . import config
from .db import get_scan, list_scans, save_scan, update_scan_result
from .agents import run_crew_synthesis, crewai_available
from .llm import synthesize_with_llm
from .synthesis import synthesize_heuristic
from .jwt_check import analyze_jwt
from .models import JwtScanRequest, RlsScanRequest
from .report import render_markdown
from .rls_check import rls_probe
from .scope import ScopeError, load_scope, validate_target

app = FastAPI(title="SupaRalph — API d'audit", version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


def _require_scope() -> list[str]:
    entries = load_scope(config.SCOPE_FILE)
    if not entries:
        raise HTTPException(
            status_code=503,
            detail="scope.txt absent ou vide — aucun périmètre autorisé. Refus de scanner.",
        )
    return entries


@app.get("/health")
def health() -> dict:
    scope_ok = bool(load_scope(config.SCOPE_FILE))
    return {"status": "ok", "service": "suparalph-backend", "version": "0.2.0", "scope_loaded": scope_ok}


@app.post("/scan/jwt")
def scan_jwt(req: JwtScanRequest) -> dict:
    _require_scope()  # le fichier doit exister et être lisible — pas de cible réseau ici, mais règle identique
    analysis = analyze_jwt(req.token, req.secret)
    issues = analysis["issues"]
    findings = [
        {"severity": i["severity"], "title": i["title"], "detail": i["detail"], "proof": None}
        for i in issues
    ]
    # zéro secret persisté : on ne stocke NI le token NI son payload — uniquement les flags
    result = {
        "valid_format": analysis["valid_format"],
        "alg": analysis["alg"],
        "signature_verified": analysis["signature_verified"],
    }
    status = "findings" if findings else "clean"
    scan_id = save_scan(config.DB_FILE, "jwt", "token-local", status, result, findings)
    return {
        "id": scan_id,
        "kind": "jwt",
        "status": status,
        "target": "token-local",
        "created_at": int(time.time()),
        "header": analysis["header"],
        "payload": analysis["payload"],
        "alg": analysis["alg"],
        "signature_verified": analysis["signature_verified"],
        "findings": findings,
    }


@app.post("/scan/rls")
def scan_rls(req: RlsScanRequest) -> dict:
    _require_scope()
    # 1) périmètre légal : refus avant le premier paquet si hors scope
    try:
        target = validate_target(req.supabase_url, config.SCOPE_FILE)
    except ScopeError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc

    # 2) sonde lecture seule (GET)
    probe = rls_probe(target, req.anon_key, req.table)
    findings = [probe["finding"]] if probe["finding"] else []
    result = {
        "verdict": probe["verdict"],
        "http_status": probe["status"],
        "rows_read": probe["rows_read"],
        "authorization_ref": req.authorization_ref,
        "proof": probe["proof"],
    }
    status = "findings" if findings else probe["verdict"]
    scan_id = save_scan(config.DB_FILE, "rls", target, status, result, findings)
    return {
        "id": scan_id,
        "kind": "rls",
        "status": status,
        "target": target,
        "created_at": int(time.time()),
        "verdict": probe["verdict"],
        "findings": findings,
    }


@app.post("/scans/{scan_id}/synthesize")
def synthesize_scan(scan_id: int) -> dict:
    """Synthétise un scan : crew CrewAI si dispo, sinon LLM direct, sinon heuristique.

    La synthèse est attachée au scan (result.synthesis). Aucune clé ni donnée
    brute de token n'est transmise au LLM au-delà des findings déjà persistés.
    """
    scan = get_scan(config.DB_FILE, scan_id)
    if scan is None:
        raise HTTPException(status_code=404, detail="Scan introuvable.")

    findings = scan.get("findings", [])
    target, kind = scan.get("target", "lab"), scan.get("kind", "jwt")

    synthesis = run_crew_synthesis(findings, target=target, kind=kind) if crewai_available() else None
    if synthesis is None:
        synthesis = synthesize_with_llm(findings, target=target, kind=kind)
    if synthesis is None:
        synthesis = synthesize_heuristic(findings, target=target, kind=kind)

    result = dict(scan.get("result") or {})
    result["synthesis"] = synthesis
    update_scan_result(config.DB_FILE, scan_id, result)
    return {"id": scan_id, "target": target, "kind": kind, "synthesis": synthesis}


@app.get("/scans")
def scans() -> dict:
    return {"scans": list_scans(config.DB_FILE)}


@app.get("/scans/{scan_id}")
def scan_detail(scan_id: int) -> dict:
    scan = get_scan(config.DB_FILE, scan_id)
    if scan is None:
        raise HTTPException(status_code=404, detail="Scan introuvable.")
    return scan


@app.get("/report/{scan_id}")
def report(scan_id: int) -> Response:
    scan = get_scan(config.DB_FILE, scan_id)
    if scan is None:
        raise HTTPException(status_code=404, detail="Scan introuvable.")
    markdown = render_markdown(scan)
    return Response(
        content=markdown,
        media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="suparalph-scan-{scan_id}.md"'},
    )
