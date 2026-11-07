# SupaRalph Audit

**Audit de sécurité Supabase : JWT, RLS, rapport prouvé par exploitation.**
Projet SI (Système d'Information) — 2026.

SupaRalph audite un projet Supabase avec un JWT obtenu légitimement ou la clé
anon du projet : tests d'algorithmes JWT (`none`, confusion HS256↔RS256, `sub`
forgeable), lecture des tables sensibles via PostgREST avec la clé anon, puis
synthèse du rapport. Chaque finding est accompagné de sa preuve : la requête et
la réponse HTTP réellement échangées.

## Démarrage

```bash
npm install
npm run dev        # http://localhost:3000 → redirige vers /fr
npm run build      # build de production
npm run lint
```

Pages :

- `/fr` et `/en` — landing bilingue (FR par défaut)
- `/fr/app` et `/en/app` — console d'audit (formulaire, scan temps réel, findings, export)

## En ligne

**Production :** https://suparalph.vercel.app — déploiement automatique à chaque
push sur `main` (repo GitHub connecté au projet Vercel `hamadalaidi14-gmailcoms-projects/suparalph`).

## Milestone 4 — bascule backend réel (2026-11-07)

Le frontend peut désormais appeler le **vrai backend** (`backend/`, Milestone 2) :

```bash
cd backend && .\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000   # backend
cp .env.example .env.local   # NEXT_PUBLIC_API_URL + NEXT_PUBLIC_RLS_TABLE + NEXT_PUBLIC_AUTHORIZATION_REF
npm run dev
```

Sémantique : `credType=jwt` ⇒ audit JWT via `POST /scan/jwt` ; `credType=anon` ⇒ sonde RLS/PostgREST sur `NEXT_PUBLIC_RLS_TABLE` (défaut `users`) via `POST /scan/rls` — **refus 403 si hors `scope.txt`**. Sans `NEXT_PUBLIC_API_URL`, tout redevient la démo embarquée (comportement Vercel inchangé). Tokens/clés : mémoire de session uniquement, jamais persistés localement. Petite limite M4 doc-backend : la synthèse des findings en vue rapport bilingue reste à aligner (le contrat réel est plus simple que le mock).

## État actuel — Milestone 1 : frontend complet, backend simulé

Le frontend est **entièrement fonctionnel** ; le scan est **simulé** par un
moteur asynchrone côté client (`lib/mock/engine.ts`) qui rejoue un catalogue de
12 findings réalistes (5 JWT + 7 RLS), avec preuves HTTP, latence et filtrage.
Les routes `app/api/scan/jwt`, `app/api/scan/rls` et `app/api/report/{id}`
sont des **contrats mock** alignés sur l'API FastAPI prévue (même forme de
réponse, header `x-suparalph-mock: true`). Le passage au vrai backend =
injecter `API_BASE_URL` et supprimer les stubs.

**Non implémenté (Milestones 2–4) :** backend FastAPI + CrewAI, agents JWT/RLS
réels, scope.txt enforced côté serveur, lab Supabase vulnérable, déploiement
(Vercel + Hugging Face Spaces), rapport LLM (Groq/Gemini).

### Honnêteté du catalogue

« 277 vecteurs d'attaque » est l'objectif du catalogue complet. Dans ce
Milestone : **15 vecteurs actifs, prouvés de bout en bout sur le lab** (les
12 ci-dessus + canaris). Le reste arrive par lots documentés.

## Stack

| Couche | Choix |
|---|---|
| Framework | Next.js 14 (App Router) + TypeScript strict |
| Style | Tailwind CSS — tokens maison (fond navy `#0D1420`, surface ardoise `#151F33`, texte `#E9ECF2`, accent signal `#FF6B3D`) |
| Typo | Fraunces (display) + Space Grotesk (texte) + IBM Plex Mono (données) via `next/font` |
| i18n | FR / EN — `app/[locale]/` + `lib/i18n/dictionaries.ts`, cookie `suparalph_lang` |
| Déploiement cible | Vercel (front) + Hugging Face Spaces Docker (backend, M2) |
| Licence | Usage autorisé uniquement — voir `scope.txt` |

## Structure

```
app/[locale]/            layout (fonts, métadonnées) + landing + console /app
app/api/scan/{jwt,rls}/  contrats mock du backend FastAPI
app/api/report/[id]/     contrat mock du rapport
components/landing/      Nav, Hero, Ticker, Method, Evidence, Detections, Scope, FAQ, Footer
components/dashboard/    Console, ScanForm, FindingItem, HistoryPanel
lib/i18n/dictionaries.ts FR + EN (une source de vérité, typée)
lib/mock/                types, findings (preuves HTTP), engine (scan simulé)
lib/report.ts            export JSON / Markdown du rapport
scope.txt                périmètre des cibles — lu par le backend (M2)
```

## Règles d'éthique & sécurité

- **Lecture d'abord.** Aucune attaque destructive (pas de DROP/DELETE/DoS).
  La seule écriture possible côté agent RLS est un **canari réversible**,
  uniquement si l'utilisateur l'autorise explicitement.
- **Zéro secret persisté.** Tokens et clés vivent en mémoire de session,
  jamais en base, jamais dans les logs, jamais dans `localStorage`
  (l'historique local ne stocke que des *résultats*, sans credentials).
- **Scope strict.** Toute cible absente de `scope.txt` → refus automatique (M2).
- **Preuves ou pas de finding.** Un finding sans réponse HTTP capturée est
  classé « observation — non exploitée », jamais « vulnérabilité confirmée ».
