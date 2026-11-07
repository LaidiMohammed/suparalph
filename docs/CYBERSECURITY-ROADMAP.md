# SupaRalph — Roadmap cybersécurité & PFE

**Projet :** SupaRalph — audit de sécurité Supabase (JWT + RLS), preuves HTTP à l'appui.
**Propriétaire :** Laidi Mohammed — Projet SI / PFE 2026.
**Dernière mise à jour :** 7 novembre 2026.
**Statut :** Milestone 1 livré, Milestone 2 livré, Milestone 3 exécuté en lab (heuristique), Milestone 4 partiel, lab RLS natif prouvé le 7 novembre 2026.

> Ce document est le roadmap **du projet**. Il complète le plan d'étude personnel
> de 12 mois conservé hors du repo (`../CYBERSECURITY-ROADMAP.md`) : le plan
> personnel construit les compétences, ce roadmap les applique et les prouve
> devant le jury. Les deux avancent en parallèle.

---

## 1. Objectif et critères de réussite

**Objectif :** livrer un outil d'audit Supabase crédible, un lab reproductible,
et un rapport défendable — sans jamais scanner une cible non autorisée.

La soutenance est réussie si le jury peut vérifier **cinq choses** :

1. Le front bilingue est en ligne et fonctionne (https://suparalph.vercel.app).
2. Le backend refuse une cible hors `scope.txt` **avant** le premier paquet (HTTP 403).
3. Le lab se lance en une commande et rejoue les scénarios JWT / RLS.
4. Chaque finding « confirmé » possède sa preuve HTTP (requête + réponse).
5. Les limites sont énoncées honnêtement (observation vs exploitation, 200 + `[]` = inconclusif).

**Non-objectifs assumés :** scanner des sites tiers, contourner des logs,
« ne laisser aucune trace », promettre 277 vecteurs pour la soutenance.
Le catalogue complet est une trajectoire, pas un livrable de jury.

---

## 2. État réel au 7 novembre 2026

| Milestone | Contenu | État | Preuve |
|---|---|---|---|
| **M1 — Frontend** | Next.js 14, landing FR/EN, console d'audit, 12 findings mock, export JSON/Markdown | ✅ Livré | `https://suparalph.vercel.app` · `/fr`, `/en`, `/fr/app` en 200 |
| **M2 — Backend** | FastAPI, `scope.txt` appliqué, analyse JWT, sonde RLS/PostgREST, SQLite, rapport Markdown | ✅ Livré | commit `909add2` · 51 tests · endpoints `/scan/*`, `/scans`, `/report/{id}` |
| **M3 — Synthèse** | CrewAI optionnel → Groq/Gemini → heuristique hors-ligne, endpoint `/scans/{id}/synthesize` | ✅ pipeline livré et exécuté en lab (heuristique hors-ligne ; LLM non testé sans clé) | commit `3b5aafd` · 51 tests · 3 synthèses générées le 2026-11-07 |
| **Lab RLS natif** | PostgreSQL 16.4 + PostgREST 16.5, proxy `/rest/v1`, rôles `anon`/`authenticated`, policies, seed, capture HTTP | ✅ exécuté et prouvé le 2026-11-07 | `lab/postgrest-native/` · preuves `docs/evidence/native-lab-2026-11-07/` |
| **Lab Supabase cloud** | Schéma vulnérable, seed, protocole cloud/CLI | ⬜ schéma livré, non exécuté (identifiants/projet cloud requis) | `supabase/` · commit `1fe51a0` |
| **M4 — Intégration** | Client `lib/api.ts` (`NEXT_PUBLIC_API_URL`), bascule mock/réel, Dockerfile, HF Spaces, démo | 🟡 client + image Docker prête ; déploiement HF à faire (compte/token requis) | `lib/api.ts` · `backend/Dockerfile` · `.env.example` |
| **Rapport jury** | Template bilingue + rapport rempli avec preuves lab | 🟡 rapport rempli pour le lab natif ; relecture et signatures à faire | `docs/RAPPORT-AUDIT-NATIVE-LAB.md` |
| **Lab Juice Shop** | Docker Compose, scope local, script de démo | ✅ livré (non exécuté ici, Docker absent) | `lab/juice-shop/` |

**Faits vérifiables :** 51 tests backend passent (`pytest -q`, ~3 s, zéro réseau) ;
le lab RLS natif a produit des preuves HTTP réelles le 2026-11-07
(`secrets` 200 + 3 lignes, `internal_notes` 200 + 4 lignes, `admin_vault` 401,
canari borné 201) ; le front est déployé sur Vercel ; le client front est
branchable sur le backend via `NEXT_PUBLIC_API_URL` ; le backend n'est **pas
encore déployé** (HF Spaces, S5) ; le cloud Supabase et GoTrue **n'ont pas été
testés** faute d'identifiants dans la session.

---

## 3. Track B — Sprint PFE (8 semaines, calendrier indicatif)

> Recaler les dates sur la date de soutenance réelle. Si le jury est plus tard,
> étaler S2–S7 ; ne jamais rogner S2–S3 (preuves) ni S7 (rapport).

### S1 — 9–15 novembre 2026 : documentation, lab, template

| Tâche | Livrable | Critère d'acceptation |
|---|---|---|
| Roadmap projet | `docs/CYBERSECURITY-ROADMAP.md` | lisible par le jury, état réel sans survente |
| Spec backend M2/M3 | `docs/M2-BACKEND-SPEC.md` | chaque route et invariant correspond au code |
| Lab Juice Shop | `lab/juice-shop/` | `docker compose up -d` puis `demo.ps1` fonctionne |
| Template rapport | `docs/RAPPORT-AUDIT-TEMPLATE.md` | sections FR/EN, CVSS simplifié, bloc preuve |
| Commit + push | branche `main` | Vercel redéploie sans erreur |

### S2 — 16–22 novembre 2026 : lab Supabase et preuves RLS

> **Exécuté le 7 novembre 2026 en variante native** PostgreSQL 16.4 + PostgREST
> 16.5, sans Docker ni GoTrue : `lab/postgrest-native/`. Les critères RLS
> ci-dessous sont satisfaits et les preuves sont archivées dans
> `docs/evidence/native-lab-2026-11-07/`. La version cloud Supabase reste
> optionnelle et n'a pas été exécutée (identifiants requis).

| Tâche | Détail | Critère d'acceptation |
|---|---|---|
| Lab Supabase | schéma + seed livrés dans `supabase/` ; exécuter via SQL Editor cloud ou CLI locale | 5 tables créées, seed chargé |
| Preuve RLS critique | `GET /rest/v1/secrets` avec la clé anon | 200 + 3 lignes `CANARY-RLS-SECRET-*` |
| Preuve RLS haute | `GET /rest/v1/internal_notes` avec la clé anon | 200 + 4 lignes (policy `using (true)`) |
| Contre-preuve | `GET /rest/v1/admin_vault` avec la clé anon | 401/403 (policy restrictive) |
| Lecture publique volontaire | `GET /rest/v1/profiles` | 200 + lignes — **choix assumé**, pas un finding |
| Test backend | fixture lab (optionnelle, hors CI réseau) | verdict `open` / `blocked` vérifié |

**Piège à documenter :** PostgREST renvoie `200` même quand RLS filtre tout.
`200 + []` = **inconclusif**, jamais un « pass ». Seul un lab seedé permet de conclure.

**Cohérence du catalogue :** le lab livré prouve `secrets` (critique) et
`internal_notes` (haute). Le mock RLS-001 parle de `profiles` et RLS-002 de
`sessions` : ce sont des exemples de catalogue, pas une correspondance 1:1 avec
le schéma du lab. Ne pas présenter `profiles` du lab comme une faille : sa
lecture publique est volontaire.

### S3 — 23–29 novembre 2026 : scénarios JWT et preuves

> Le lab RLS ne configure pas GoTrue. Les scénarios JWT sont d'abord des
> **analyses locales** ; la confirmation serveur exige un Supabase self-hosted
> ou une configuration dédiée. Ne jamais présenter une analyse locale comme une
> exploitation serveur.

| Scénario | Ce qu'on prouve | Limite honnête |
|---|---|---|
| `alg=none` | le token déclare ne pas être signé | acceptation serveur à constater sur un lab self-hosted |
| HS256 faible | le secret est dans le dictionnaire local | ne pas prétendre avoir cassé un secret fort |
| `exp` expiré | le token est hors fenêtre temporelle | vérifier la configuration GoTrue avant de conclure |
| `sub` forgé | nécessite une route serveur qui reflète `sub` sans vérifier la signature | non reproductible sur un cloud managé sans endpoint vulnérable |
| Confusion HS/RS | clé publique utilisée comme secret HMAC | lab self-hosted uniquement |

**Livrable :** ≥ 5 findings JWT documentés, chacun étiqueté **analyse locale**
ou **confirmé serveur**. Pas d'objectif chiffré de confirmations si le lab
managé ne le permet pas.

### S4 — 30 novembre–6 décembre 2026 : valider l'intégration front (M4)

Le client `lib/api.ts` est déjà livré. Reste à le valider :

- `.env.local` : `NEXT_PUBLIC_API_URL=http://localhost:8000`,
  `NEXT_PUBLIC_RLS_TABLE=secrets`, `NEXT_PUBLIC_AUTHORIZATION_REF=<référence ≥ 8>`.
- Tester un scan JWT (token du lab) et un scan RLS (`secrets`) de bout en bout.
- Vérifier que la preuve HTTP s'affiche (le mapping lit `finding.proof`).
- Gestion des erreurs : 403 hors scope, 503 scope absent, timeout, backend éteint.
- Le mode mock reste actif **sans** `NEXT_PUBLIC_API_URL` (démo Vercel inchangée).
- Aligner ce qui manque : CVSS, recommandations par finding, traduction EN.

**Critère :** un scan réel sur le lab remplit la console, preuve visible, sans
changement visuel majeur.

### S5 — 7–13 décembre 2026 : déploiement backend

- `Dockerfile` FastAPI, port 7860, Hugging Face Spaces (Docker).
- `SCOPE_FILE` monté en lecture seule, `SUPARALPH_DB` sur volume éphémère.
- Clés LLM en **secrets HF**, jamais dans l'image ni le repo.
- CORS limité à `https://suparalph.vercel.app` + `http://localhost:3000`.
- Warm-up avant démo (le Space s'endort).
- Smoke tests : `/health`, `/scan/jwt`, `/scan/rls` (lab), `/report/{id}`.

**Repli :** backend local + tunnel (ngrok/Cloudflare Tunnel) si HF Spaces est indisponible.

### S6 — 14–20 décembre 2026 : benchmark et métriques

| Mesure | Cible | Méthode |
|---|---|---|
| Findings prouvés sur le lab | ≥ 10 (JWT + RLS) | comptage manuel + preuves |
| Findings avec preuve HTTP | 100 % des « confirmés » | revue du rapport |
| Faux positifs | < 10 % | revue croisée |
| Temps de scan | < 30 s (hors LLM) | chrono |
| Synthèse | < 1 s heuristique, < 15 s LLM | logs |
| Reproductibilité lab | < 2 min de `up` à la première preuve | chrono |
| Tests backend | 51/51 | `pytest -q` |

**Juice Shop** sert de benchmark HTTP générique (headers, version exposée,
recherche SQLi en lecture seule) — **pas** de preuve RLS/JWT Supabase. Le dire
explicitement dans le rapport.

### S7 — 21–27 décembre 2026 : rapport et plan de remédiation

- Remplir `docs/RAPPORT-AUDIT-TEMPLATE.md` avec les preuves du lab.
- Synthèse exécutive : 5 phrases, verdict, 3 priorités.
- Tableau de remédiation : action, propriétaire, délai, vérification.
- Annexes : `scope.txt`, matrice de tests, glossaire, limites.
- Relecture « avocat du diable » : chaque affirmation est-elle prouvée ?

### S8 — 28 décembre 2026–3 janvier 2027 : répétition générale

- Démo chronométrée : 10 min (5 min outil, 3 min preuves, 2 min limites).
- Plan B : vidéo de secours + captures + backend local.
- Q&A : 20 questions probables (voir §9).
- Checklist matériel : Docker démarré, lab up, front en ligne, rapport PDF, slides.

---

## 4. Track A — Plan d'étude cybersécurité (12 mois, résumé)

Le détail semaine par semaine est dans le plan personnel (`../CYBERSECURITY-ROADMAP.md`).
Ce tableau relie chaque phase au projet.

| Phase | Semaines | Focus | Certification cible | Application SupaRalph |
|---|---|---|---|---|
| 0 — Fondations | 1–4 | OS, Linux, réseau, HTTP | — | lire un échange HTTP, comprendre les ports |
| 1 — Socle sécurité | 5–12 | crypto, PKI, TLS, CIA | **CompTIA Security+** | JWT, signatures, clés, TLS |
| 2 — Offensif | 13–24 | OWASP Top 10, Burp, scans | **eJPT / PNPT** | JWT, RLS, IDOR, preuves |
| 3 — Défensif | 25–34 | SIEM, forensics, IR | **CySA+ / BTL1** | logs, détection, rapport |
| 4 — Spécialisation | 35–44 | AppSec / cloud | **OSCP ou CCSK** | audit Supabase, cloud |
| 5 — Employabilité | 45–52 | CV, entretiens, portfolio | — | ce projet + write-ups |

**Règle :** 70 % pratique, 30 % théorie. Chaque notion apprise doit produire
un artefact dans SupaRalph (test, finding, preuve, paragraphe de rapport).

---

## 5. Matrice de compétences

Niveau visé : 1 = notions, 3 = autonome avec documentation, 5 = capable de former.

| Compétence | Cible | Preuve exigée |
|---|---|---|
| JWT (structure, alg, claims) | 4 | findings JWT-001 à JWT-005 + tests |
| RLS PostgreSQL / Supabase | 4 | policies du lab + preuves 200/401 |
| PostgREST | 3 | sonde `/rest/v1/` + interprétation |
| FastAPI / Pydantic | 4 | backend M2 + 51 tests |
| Next.js / TypeScript | 3 | front M1 déployé |
| Docker / lab reproductible | 3 | Juice Shop + Supabase local |
| Analyse de risque / CVSS | 3 | rapport jury + remédiation |
| Rédaction de rapport | 4 | rapport rempli, relu, signé |
| Orchestration LLM | 3 | fallback heuristique + JSON strict |
| Éthique / périmètre | 5 | `scope.txt`, 403, limites écrites |

---

## 6. Indicateurs et preuves

| KPI | Seuil | Où le vérifier |
|---|---|---|
| Tests backend | 51/51 | `cd backend && pytest -q` |
| Couverture des règles de scope | 100 % des cas documentés | `tests/test_scope.py` |
| Findings confirmés avec preuve | 100 % | rapport + JSON |
| Cibles hors scope refusées | 403 systématique | test + démo live |
| Secrets persistés | 0 | revue SQLite + grep |
| Lab reproductible | < 2 min | `docker compose up -d` |
| Front en ligne | 200 sur `/fr`, `/en`, `/fr/app` | curl |
| Rapport complet | 9 sections + annexes | template rempli |

---

## 7. Risques et parades

| Risque | Impact | Parade |
|---|---|---|
| Cible hors scope scannée | juridique + crédibilité | `validate_target()` avant tout paquet, tests, revue |
| Secret dans un log/rapport | compromission | jamais de token/clé en base, caviardage, grep avant commit |
| Hallucination LLM | rapport faux | validation JSON stricte, repli heuristique, relecture humaine |
| Lab non reproductible | démo ratée | Compose + seed versionnés, reset documenté, vidéo de secours |
| Confusion « 200 + [] = faille » | faux positif | verdict `inconclusive` explicite |
| Dépendance HF Spaces | backend indisponible | warm-up + repli local + tunnel |
| Dérive du périmètre en démo | question du jury | dire « lab uniquement » avant chaque manipulation |
| Manque de temps | livrable incomplet | priorité S2–S3–S7 ; benchmark optionnel |

---

## 8. Routine hebdomadaire

| Jour | Bloc (1,5–2 h) | Contenu |
|---|---|---|
| Lundi | Théorie | OWASP / Supabase docs / cours certif |
| Mardi | Lab | scénario JWT ou RLS, preuve capturée |
| Mercredi | Code | backend/front, tests |
| Jeudi | Lab | deuxième scénario, contre-preuve |
| Vendredi | Rapport | rédiger 1 finding complet |
| Samedi | Deep work (3–4 h) | intégration, déploiement, relecture |
| Dimanche | Revue | flashcards, checklist, ajustement du plan |

---

## 9. Checklist soutenance

**Avant la démo**

- [ ] `docker compose up -d` dans `lab/juice-shop/` → conteneur healthy.
- [ ] Lab Supabase démarré et seedé (S2).
- [ ] Backend local `uvicorn` sur le port 8000, `/health` OK.
- [ ] Front en ligne ou `npm run dev`, `/fr/app` OK.
- [ ] `scope.txt` ne contient que le lab.
- [ ] Rapport PDF prêt, captures incluses.
- [ ] Vidéo de secours (5 min) prête.

**Q&A probable**

1. Pourquoi 12 findings et pas 277 ? → catalogue complet = trajectoire ; 12 prouvés = livrable honnête.
2. Comment savez-vous que la cible est autorisée ? → `scope.txt` + 403 avant le premier paquet + référence d'autorisation.
3. `200 + []` est-il une faille ? → non, inconclusif ; seul un lab seedé permet de conclure.
4. Pourquoi un LLM ? → synthèse, pas de décision ; repli heuristique déterministe.
5. Que faites-vous des secrets ? → jamais persistés, jamais loggés, jamais envoyés au LLM.
6. Pourquoi Juice Shop ? → lab HTTP générique reproductible ; pas une preuve Supabase.
7. Quelle est la limite de l'outil ? → lecture seule, pas de post-exploitation, pas de DoS.
8. Comment est calculé le CVSS ? → score simplifié documenté, revu manuellement.
9. Que se passe-t-il si le backend tombe ? → mode mock de démonstration, pas de faux résultats.
10. Quelle est la prochaine étape ? → catalogue de vecteurs, couverture, intégration CI.

---

## 10. Références

- OWASP — JSON Web Token Cheat Sheet : https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html
- Supabase — Row Level Security : https://supabase.com/docs/guides/database/postgres/row-level-security
- PostgREST — API : https://postgrest.org/en/stable/
- FIRST — CVSS v3.1 : https://www.first.org/cvss/v3-1/specification-document
- NIST SP 800-115 — Technical Guide to Information Security Testing : https://csrc.nist.gov/pubs/sp/800/115/final
- PTES — Penetration Testing Execution Standard : http://www.pentest-standard.org/
- OWASP Juice Shop : https://owasp.org/www-project-juice-shop/
- FastAPI : https://fastapi.tiangolo.com/
- CrewAI : https://docs.crewai.com/

---

> **Règle d'or :** une preuve ou rien. Un finding sans réponse HTTP capturée
> reste une observation — jamais une vulnérabilité confirmée.
