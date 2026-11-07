"""Sonde RLS / PostgREST — lecture anonyme des tables d'un projet Supabase.

Pour `GET {supabase_url}/rest/v1/{table}?select=*&limit=N` avec la clé anon :

  - 200 + lignes   → la clé anon lit des données : RLS absente ou permissive
                     (severity high, preuve HTTP capturée)
  - 200 + []      → inconclusif : PostgREST renvoie 200 même si RLS filtre
                     toutes les lignes ; l'absence de lignes ne prouve rien.
                     Utilisez un lab seedé pour conclure.
  - 401 / 403     → lecture anonyme refusée (RLS ou auth requis) : OK
  - 404           → table absente du schema cache / non exposée
  - réseau KO     → unreachable

Cette sonde ne fait QUE des GET. Aucune écriture. Aucune donnée n'est persistée :
seul le compte de lignes et la réponse brute (tronquée) servent de preuve.
"""
from __future__ import annotations

import json
import httpx

_PROOF_RESPONSE_LIMIT = 2000


def _classify(status: int, body: bytes) -> tuple[str, list]:
    if 200 <= status < 300:
        try:
            rows = json.loads(body)
            if isinstance(rows, list):
                if len(rows) > 0:
                    return "open", rows
                return "inconclusive", rows
        except ValueError:
            pass
        return "inconclusive", []
    if status in (401, 403):
        return "blocked", []
    if status == 404:
        return "not_found", []
    return "unexpected", []


def rls_probe(
    supabase_url: str,
    anon_key: str,
    table: str,
    *,
    limit: int = 3,
    timeout: float = 10.0,
    transport: httpx.BaseTransport | None = None,
) -> dict:
    """Renvoie {verdict, status, rows_read, finding(optional), proof}."""
    base = supabase_url.rstrip("/")
    rest = f"{base}/rest/v1/{table}?select=*&limit={limit}"
    request_headers = {
        "apikey": anon_key,
        "Authorization": f"Bearer {anon_key}",
        "Accept": "application/json",
    }
    proof_request = f"GET {rest}\napikey: <clé anon>\nAuthorization: Bearer <clé anon>"

    try:
        with httpx.Client(transport=transport, timeout=timeout) as client:
            resp = client.get(rest, headers=request_headers)
    except httpx.HTTPError as exc:
        return {
            "verdict": "unreachable",
            "status": None,
            "rows_read": 0,
            "finding": None,
            "proof": {"request": proof_request, "response": f"réseau KO : {exc}"},
        }

    body = resp.content
    verdict, rows = _classify(resp.status_code, body)
    truncated = body[:_PROOF_RESPONSE_LIMIT].decode("utf-8", errors="replace")
    proof = {
        "request": proof_request,
        "response": f"HTTP/1.1 {resp.status_code}\n{truncated}",
    }

    finding = None
    if verdict == "open":
        finding = {
            "title": f"Table `{table}` lisible par la clé anon",
            "severity": "high",
            "detail": (
                f"PostgREST renvoie {len(rows)} ligne(s) en lecture anonyme sur `{table}`. "
                "La policy RLS est absente ou autorisée en lecture public — corrigez la policy et rejouez le scan."
            ),
            "proof": proof,
        }

    return {
        "verdict": verdict,
        "status": resp.status_code,
        "rows_read": len(rows) if isinstance(rows, list) else 0,
        "finding": finding,
        "proof": proof,
    }
