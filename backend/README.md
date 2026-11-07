# SupaRalph — Backend (Milestones 2 & 3)

Backend FastAPI de l'audit SupaRalph : analyse JWT, sonde RLS/PostgREST et
synthèse des findings, avec **`scope.txt` appliqué côté serveur avant toute
requête réseau**. Milestone 3 implémenté (CrewAI optionnel → Groq/Gemini →
heuristique). Milestone 4 : bascule front livrée (`lib/api.ts`), déploiement
HF Spaces à venir. Spécification détaillée : `../docs/M2-BACKEND-SPEC.md`.

## Démarrage

```bash
python -m venv .venv
.venv\Scripts\activate          # Windows
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
# docs : http://localhost:8000/docs
```

> **Note machine (2026-11)** : sur ce poste, `python` nu pointe vers le shim du
> Microsoft Store — utiliser le venv explicitement : `.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000`
> (ou un Python réel installé). Le venv a déjà été créé et les deps installées.

Variables d'environnement : `SCOPE_FILE` (défaut : `../scope.txt`),
`SUPARALPH_DB` (défaut : `./suparalph.db`, gitignorée), `GROQ_API_KEY` puis
`GEMINI_API_KEY`/`GOOGLE_API_KEY` pour la synthèse LLM. Aucun `.env` n'est
chargé automatiquement : exporter les variables dans le shell ou les déclarer
comme secrets de déploiement.

## Tests

```bash
pytest -q     # 51 tests — aucun accès réseau (transport mocké)
```

## Endpoints

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/health` | état + lecture du scope |
| POST | `/scan/jwt` | analyse d'un token (format, alg=none, kid, exp, weak secrets HS, vérification si `secret` fourni) |
| POST | `/scan/rls` | sonde GET lecture seule sur `/rest/v1/{table}` avec la clé anon — **refus 403 si hors scope** |
| POST | `/scans/{id}/synthesize` | synthèse : CrewAI → Groq/Gemini → heuristique, mode explicite |
| GET | `/scans` | historique (50 derniers) |
| GET | `/scans/{id}` | détail + findings |
| GET | `/report/{id}` | rapport Markdown (téléchargeable) |
| POST | `/scans/{id}/synthesize` | synthèse du scan (cascade crew CrewAI → LLM → heuristique), attachée à `result.synthesis` |

## Synthèse IA (Milestone 3 — 2026-11-07)

`POST /scans/{id}/synthesize` construit la synthèse exécutive (verdict + 3–5 phrases) par cascade :

1. **CrewAI** (`app/agents.py`) — si `pip install crewai` a été fait ET une clé LLM présente (`GROQ_API_KEY`, sinon `GEMINI_API_KEY`/`GOOGLE_API_KEY`), jamais requis ;
2. **LLM direct** (`app/llm.py`) — Groq (`llama-3.1-8b-instant`) puis Gemini (`gemini-2.0-flash`), timeout 15 s, 1 retry, parsing JSON défensif ;
3. **Heuristique hors-ligne** (`app/synthesis.py`) — toujours disponible, déterministe, utilisée quand aucun LLM ne répond.

Aucune clé n'est persistée ni loggée. Le résultat porte `mode: heuristic | llm-groq | llm-gemini | crew-groq | crew-gemini` — jamais un verdict inventé. 51 tests pytest (dont la cascade mockée, zéro réseau).

## Règles non négociables

- **Périmètre d'abord.** `validate_target()` lève une 403 avant d'envoyer le premier paquet.
  Entrées `scope.txt` : hôte exact, `host:port`, wildcard `*.x`, CIDR (`192.168.0.0/24`),
  URL complète (schéma/chemin ignorés). Commentaires `#` acceptés.
- **Lecture seule.** La sonde RLS ne fait que des GET. Aucune écriture, aucun canari ici.
- **Zéro secret persisté.** Tokens et clés anon en mémoire de requête uniquement.
  La base ne stocke ni token, ni payload, ni clé : kind, cible (hôte), date,
  verdicts, flags, et la preuve HTTP tronquée (sans la clé, remplacée par
  `<clé anon>`). La preuve peut contenir des lignes échantillons : caviardage
  PII prévu en M4.
- **Honnêteté des verdicts.** `200` + lignes ⇒ clé anon lit des données (finding high).
  `200` + `[]` ⇒ **inconclusif** (PostgREST renvoie 200 même filtré par RLS) — conclusion valable uniquement sur lab seedé.
  `alg=none` déclaré ⇒ finding critique sur la **déclaration** ; la confirmation serveur relève du lab/pentest manuel.

## Alignement front (M4)

Le client `lib/api.ts` gère la bascule :

- sans `NEXT_PUBLIC_API_URL` → mock embarqué (Vercel inchangé) ;
- avec → `POST /scan/jwt` (credential JWT) ou `POST /scan/rls` (clé anon),
  puis mapping vers le `ScanResult` du front.

Variables front : `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_RLS_TABLE` (défaut
`secrets`), `NEXT_PUBLIC_AUTHORIZATION_REF` (≥ 8 caractères, obligatoire pour
un scan RLS réel). Reste à aligner : CVSS, recommandations par finding et
traduction EN (le backend renvoie aujourd'hui du français, le client duplique
le texte FR/EN).

## Lab de validation

Deux labs, deux usages :

- `../lab/juice-shop/` — lab Docker local (Juice Shop) pour la méthodologie
  HTTP et la démo reproductible. **Pas** une preuve Supabase : `/scan/rls`
  cible PostgREST, pas Juice Shop.
- `../supabase/` — lab Supabase volontairement vulnérable : migrations, seed
  et protocole cloud (sans Docker) ou CLI locale. À exécuter puis prouver en
  S2. Tant que le lab n'est pas seedé, interpréter les verdicts `inconclusive`
  sur cible vide comme non concluants — jamais comme un pass.

## Déploiement

HF Spaces (Docker, FastAPI seul) en cible principale, avec warm-up avant démo ;
repli local + ngrok comme AEGIS. La clé anon n'est jamais embarquée dans l'image.
