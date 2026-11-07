"""Agents CrewAI — optionnels, activés uniquement si le package est installé.

`run_crew_synthesis` tente d'importer crewai à l'appel ; si indisponible,
retourne None (le caller retombe sur l'heuristique ou le LLM direct).
Les agents ne reçoivent QUE la liste de findings et la cible — jamais de clé,
jamais de données au-delà du scope déjà validé.
"""
from __future__ import annotations

import json
import os


def crewai_available() -> bool:
    try:
        import crewai  # noqa: F401
    except ImportError:
        return False
    return True


def run_crew_synthesis(
    findings: list[dict],
    *,
    target: str,
    kind: str,
    llm_provider: str | None = None,
) -> dict | None:
    """Construit et exécute une crew (analyse JWT/RLS → rédaction) si possible.

    Retourne un dict {mode:'crew-*', verdict, summary, priorities} ou None si
    crewai/LLM indisponibles. Ne lève pas d'exception hors environnement très dégradé.
    """
    if not findings:
        return None
    try:
        from crewai import Agent, Crew, Task, LLM  # type: ignore
    except ImportError:
        return None

    key = None
    provider = None
    if llm_provider != "gemini" and os.environ.get("GROQ_API_KEY"):
        key, provider = os.environ["GROQ_API_KEY"], "groq"
    elif os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY"):
        key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
        provider = "gemini"
    if not key:
        # CrewAI peut utiliser son LLM par défaut si configuré, mais on reste explicite.
        return None

    try:
        llm = LLM(
            model="groq/llama-3.1-8b-instant" if provider == "groq" else "gemini/gemini-2.0-flash",
            api_key=key,
            temperature=0.2,
        )
    except Exception:
        return None

    brief = json.dumps(
        [
            {"severity": f.get("severity"), "title": f.get("title"), "detail": str(f.get("detail", ""))[:300]}
            for f in findings[:40]
        ],
        ensure_ascii=False,
    )

    analyst = Agent(
        role="Analyste en sécurité applicative",
        goal="Identifier le finding le plus grave et la chaîne de remédiation prioritaire.",
        backstory="Pentester senior : factuel, sans jargon marketing, chaque affirmation adossée aux findings fournis.",
        llm=llm,
        verbose=False,
    )
    writer = Agent(
        role="Rédacteur technique de rapport",
        goal="Rédiger 3 à 5 phrases de synthèse exécutive en français, signables par un ingénieur sécurité.",
        backstory="Style : rapport PFE — dense, honnête, sans hyperbole ni emoji.",
        llm=llm,
        verbose=False,
    )
    analyze_task = Task(
        description=f"Analyse ces findings d'audit {kind.upper()} sur {target} : {brief}. "
        "Donne le verdict global (critique/majeur/modere/faible/clean) et les 5 titres prioritaires.",
        expected_output='JSON {"verdict": "...", "priorities": ["..."]}',
        agent=analyst,
    )
    write_task = Task(
        description="À partir de l'analyse précédente, rédige le résumé exécutif.",
        expected_output="3 à 5 phrases en français, ton rapport technique.",
        agent=writer,
        context=[analyze_task],
    )
    crew = Crew(agents=[analyst, writer], tasks=[analyze_task, write_task], verbose=False)

    try:
        result = crew.kickoff()
    except Exception:
        return None

    raw = str(getattr(result, "raw", result) or "").strip()
    # On extrait le verdict si possible, sinon on renvoie le résumé brut (jamais fabriqué).
    verdict = "modere"
    text = raw.lower()
    for v in ("critique", "majeur", "modere", "faible", "clean"):
        if v in text:
            verdict = v
            break
    return {
        "mode": f"crew-{provider}",
        "verdict": verdict,
        "summary": raw[:1200],
        "priorities": [],
    }
