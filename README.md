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

Backend (optionnel pour la démo front, requis pour un vrai scan) :

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
.\.venv\Scripts\python.exe -m pytest -q   # 51 tests, aucun accès réseau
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

Sémantique : `credType=jwt` ⇒ audit JWT via `POST /scan/jwt` ; `credType=anon` ⇒ sonde RLS/PostgREST sur `NEXT_PUBLIC_RLS_TABLE` (défaut `secrets`, la table critique du lab) via `POST /scan/rls` — **refus 403 si hors `scope.txt`**. Sans `NEXT_PUBLIC_API_URL`, tout redevient la démo embarquée (comportement Vercel inchangé). Tokens/clés : mémoire de session uniquement, jamais persistés localement. Petite limite M4 doc-backend : la synthèse des findings en vue rapport bilingue reste à aligner (le contrat réel est plus simple que le mock).

## État actuel — M1 livré, M2 livré, M3 validé en lab, M4 partiel

| Milestone | Contenu | État |
|---|---|---|
| **M1 — Frontend** | Next.js 14, landing bilingue, console d'audit, 12 findings de démonstration, export JSON/Markdown | ✅ livré, déployé |
| **M2 — Backend** | FastAPI, `scope.txt` appliqué avant tout réseau, analyse JWT, sonde RLS/PostgREST, SQLite, rapport Markdown | ✅ livré — 51 tests |
| **M3 — Synthèse** | CrewAI optionnel → Groq/Gemini → heuristique hors-ligne, endpoint `/scans/{id}/synthesize` | ✅ pipeline livré et exécuté en lab (heuristique hors-ligne ; LLM non testé sans clé) |
| **Lab RLS natif** | PostgreSQL 16.4 + PostgREST 16.5, proxy `/rest/v1`, rôles `anon`/`authenticated`, policies, seed, capture HTTP | ✅ exécuté le 2026-11-07 — 2 findings confirmés + 2 contrôles |
| **M4 — Intégration** | Client front `lib/api.ts` (`NEXT_PUBLIC_API_URL`), bascule mock/réel, Dockerfile + HF Spaces, démo | 🟡 client + image Docker prêts ; déploiement HF à faire (compte requis) |
| **Lab Supabase cloud** | Schéma vulnérable, seed, protocole cloud ou CLI locale (`supabase/`) | ⬜ schéma livré, non exécuté (identifiants/projet cloud requis) |

Le front reste utilisable **sans backend** : le moteur `lib/mock/engine.ts`
rejoue 12 findings réalistes (5 JWT + 7 RLS), avec preuves HTTP, latence et
filtrage. Les routes `app/api/scan/jwt`, `app/api/scan/rls` et
`app/api/report/{id}` sont des **contrats mock** (`x-suparalph-mock: true`).

Le backend réel expose `/scan/jwt`, `/scan/rls`, `/scans`, `/report/{id}` et
`/scans/{id}/synthesize`. Il fonctionne hors-ligne (synthèse heuristique) et ne
persiste **aucun** token, payload ou clé anon.

**Preuves du lab natif (2026-11-07) :** le lab PostgreSQL + PostgREST a prouvé
`secrets` lisible par la clé anon (200 + 3 lignes), `internal_notes` lisible via
policy `using (true)` (200 + 4 lignes), le refus `admin_vault` (401) et une
écriture canari bornée (201). Le rapport rempli est dans
`docs/RAPPORT-AUDIT-NATIVE-LAB.md` ; les preuves caviardées dans
`docs/evidence/native-lab-2026-11-07/`.

**Reste à faire :** rejouer sur un projet Supabase cloud avec GoTrue
(identifiants requis) pour tester l'acceptation serveur des JWT, déployer le
backend (image Docker prête, compte HF requis), faire relire et signer le
rapport. Le client front est déjà branchable via `.env.local`. Voir
`docs/CYBERSECURITY-ROADMAP.md`.

### Honnêteté du catalogue

« 277 vecteurs d'attaque » est l'objectif du catalogue complet. Aujourd'hui :
**12 findings de démonstration** (5 JWT + 7 RLS) et **11 contrôles JWT
réellement implémentés** dans le backend. Les findings du mock qui ne sont pas
encore reproductibles par le backend sont listés sans détour dans
`docs/M2-BACKEND-SPEC.md` §11. Aucun chiffre n'est gonflé pour le jury.

## Documentation

| Document | Contenu |
|---|---|
| `docs/CYBERSECURITY-ROADMAP.md` | roadmap projet, sprint PFE 8 semaines, plan d'étude 12 mois |
| `docs/M2-BACKEND-SPEC.md` | spec FastAPI : routes, scope, JWT, RLS, synthèse, écarts connus |
| `docs/RAPPORT-AUDIT-TEMPLATE.md` | template de rapport d'audit bilingue FR/EN |
| `docs/RAPPORT-AUDIT-NATIVE-LAB.md` | rapport rempli avec les preuves du lab natif (2026-11-07) |
| `docs/evidence/native-lab-2026-11-07/` | preuves HTTP caviardées, rapports backend, empreintes SHA-256 |
| `lab/postgrest-native/README.md` | lab PostgreSQL + PostgREST sans Docker, proxy `/rest/v1` |
| `lab/juice-shop/README.md` | lab Docker local + preuves HTTP reproductibles |
| `supabase/README-lab.md` | lab Supabase volontairement vulnérable : schéma, seed, protocole cloud/CLI |

## Stack

| Couche | Choix |
|---|---|
| Framework | Next.js 14 (App Router) + TypeScript strict |
| Style | Tailwind CSS — tokens maison (fond navy `#0D1420`, surface ardoise `#151F33`, texte `#E9ECF2`, accent signal `#FF6B3D`) |
| Typo | Fraunces (display) + Space Grotesk (texte) + IBM Plex Mono (données) via `next/font` |
| i18n | FR / EN — `app/[locale]/` + `lib/i18n/dictionaries.ts`, cookie `suparalph_lang` |
| Déploiement cible | Vercel (front) + Hugging Face Spaces Docker (backend, M4) |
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
lib/api.ts               client backend réel (M4) — bascule via NEXT_PUBLIC_API_URL
lib/report.ts            export JSON / Markdown du rapport
backend/app/             FastAPI M2/M3 : scope, JWT, RLS, synthèse, rapport
backend/tests/           51 tests, zéro réseau (httpx mocké)
docs/                    roadmap, spec backend, template + rapport jury, preuves
lab/juice-shop/          Docker Compose local + demo.ps1 (preuves HTTP)
lab/postgrest-native/    lab PostgreSQL + PostgREST sans Docker + capture HTTP
supabase/                lab vulnérable : migrations, seed, protocole
scope.txt                périmètre des cibles — lu par le backend
```

## Règles d'éthique & sécurité

- **Lecture d'abord.** Le backend actuel n'effectue que des `GET`. Aucune
  attaque destructive (pas de DROP/DELETE/DoS). Le lab Supabase fournit une
  table **canari** dédiée (INSERT borné) pour prouver une faille d'écriture,
  mais le backend n'automatise pas encore cette écriture.
- **Zéro secret persisté.** Tokens et clés vivent en mémoire de session,
  jamais en base, jamais dans les logs, jamais dans `localStorage`
  (l'historique local ne stocke que des *résultats*, sans credentials).
- **Scope strict.** Toute cible absente de `scope.txt` → refus HTTP 403 avant
  le premier paquet (implémenté et testé).
- **Preuves ou pas de finding.** Un finding sans réponse HTTP capturée est
  classé « observation — non exploitée », jamais « vulnérabilité confirmée ».
