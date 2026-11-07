"""Wrapper LLM (Groq / Gemini) pour la synthèse des findings.

- Lecture des clés uniquement depuis l'environnement : GROQ_API_KEY, puis
  GEMINI_API_KEY ou GOOGLE_API_KEY. Aucune clé n'est persistée ni loggée.
- Timeout strict (15 s), une tentative de retry sur 5xx / erreur réseau.
- Parsing JSON défensif : tout déchet ⇒ None (le caller retombe sur l'heuristique).
- Honnêteté : si aucune clé n'est présente ou si l'API est en échec, la synthèse
  renvoyée est de mode "heuristic" — jamais un verdict LLM inventé.
"""
from __future__ import annotations

import json
import os
import re
import time

import httpx

_TIMEOUT = 15.0
_CONTENT_RE = re.compile(r"\{.*\}", re.DOTALL)

_SYS = (
    "Tu es un pentester senior. Réponds UNIQUEMENT avec un objet JSON valide, "
    'sans markdown ni texte hors JSON : {"verdict": "critique|majeur|modere|faible|clean", '
    '"summary": "<3 à 5 phrases en français>", "priorities": ["<titre finding 1>", ...]}. '
    "Le verdict reflète le finding le plus grave. Le résumé écrit la phrase qu'un senior signerait."
)


def _build_user(findings: list[dict], target: str, kind: str) -> str:
    brief = [
        {
            "severity": f.get("severity"),
            "title": f.get("title"),
            "detail": str(f.get("detail", ""))[:300],
            "evidence": bool(f.get("proof")),
        }
        for f in findings[:40]
    ]
    return (
        f"Cible : {target}\nType d'audit : {kind}\n"
        f"Findings (JSON) :\n{json.dumps(brief, ensure_ascii=False)}\n"
        "Rends le verdict et le résumé."
    )


def _extract_json(text: str) -> dict | None:
    match = _CONTENT_RE.search(text or "")
    if not match:
        return None
    try:
        data = json.loads(match.group(0))
    except ValueError:
        return None
    if not isinstance(data, dict):
        return None
    verdict = str(data.get("verdict", "")).lower().strip()
    if verdict not in {"critique", "majeur", "modere", "faible", "clean"}:
        return None
    summary = str(data.get("summary", "")).strip()
    if len(summary) < 10:
        return None
    priorities = data.get("priorities", [])
    if not isinstance(priorities, list):
        priorities = []
    return {
        "mode": "llm",
        "verdict": verdict,
        "summary": summary,
        "priorities": [str(p) for p in priorities[:5]],
    }


def _chat_groq(prompt: str, key: str, transport: httpx.BaseTransport | None) -> str | None:
    body = {
        "model": "llama-3.1-8b-instant",
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": _SYS},
            {"role": "user", "content": prompt},
        ],
    }
    try:
        with httpx.Client(transport=transport, timeout=_TIMEOUT) as client:
            resp = client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                json=body,
                headers={"Authorization": f"Bearer {key}"},
            )
        if resp.status_code >= 500:
            return None
        if resp.status_code != 200:
            return None
        data = resp.json()
        return (data.get("choices") or [{}])[0].get("message", {}).get("content", "")
    except (httpx.HTTPError, ValueError):
        return None


def _chat_gemini(prompt: str, key: str, transport: httpx.BaseTransport | None) -> str | None:
    body = {
        "contents": [{"parts": [{"text": _SYS + "\n\n" + prompt}]}],
        "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"},
    }
    try:
        with httpx.Client(transport=transport, timeout=_TIMEOUT) as client:
            resp = client.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={key}",
                json=body,
            )
        if resp.status_code != 200:
            return None
        data = resp.json()
        candidates = data.get("candidates") or []
        parts = ((candidates[0].get("content") or {}).get("parts") or [{}]) if candidates else []
        return parts[0].get("text", "") if parts else ""
    except (httpx.HTTPError, ValueError, IndexError):
        return None


def synthesize_with_llm(
    findings: list[dict],
    *,
    target: str = "lab",
    kind: str = "jwt",
    transport: httpx.BaseTransport | None = None,
) -> dict | None:
    """Essaie Groq puis Gemini (max 2 tentatives, puis None ⇒ fallback heuristique)."""
    if not findings:
        return None
    prompt = _build_user(findings, target, kind)
    groq_key = os.environ.get("GROQ_API_KEY")
    gemini_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")

    for attempt in (1, 2):
        for name, key, chat, mode in (
            ("groq", groq_key, _chat_groq, "llm-groq"),
            ("gemini", gemini_key, _chat_gemini, "llm-gemini"),
        ):
            if not key:
                continue
            text = chat(prompt, key, transport)
            parsed = _extract_json(text or "")
            if parsed:
                parsed["mode"] = mode
                return parsed
        if attempt == 1:
            time.sleep(0.5)
    return None
