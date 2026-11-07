# Rapport d'audit de sécurité — Lab RLS natif SupaRalph
# Security audit report — SupaRalph native RLS lab

> **Note de lecture.** Ce rapport est **rempli** avec les preuves réelles du lab
> PostgreSQL + PostgREST exécuté le 7 novembre 2026. Le template générique reste
> disponible dans [`RAPPORT-AUDIT-TEMPLATE.md`](RAPPORT-AUDIT-TEMPLATE.md).
>
> **Reading note.** This report is **filled** with real evidence from the
> PostgreSQL + PostgREST lab run on 7 November 2026. The generic template
> remains available in [`RAPPORT-AUDIT-TEMPLATE.md`](RAPPORT-AUDIT-TEMPLATE.md).

---

## 0. Fiche du rapport / Report metadata

| Champ / Field | Valeur / Value |
|---|---|
| Client / Client | SupaRalph — projet SI/PFE (lab interne) |
| Projet / Project | SupaRalph — audit Supabase JWT/RLS |
| Type d'audit / Audit type | Audit RLS/PostgREST — lab local / RLS/PostgREST audit — local lab |
| Environnement / Environment | **LAB** — PostgreSQL 16.4 + PostgREST 16.5, couche compatible Supabase, **sans GoTrue** |
| Dates / Dates | 2026-11-07, capture 17:46–17:47 CET |
| Version / Version | 1.0 |
| Auteur / Author | Équipe SupaRalph (PFE) |
| Relecteur / Reviewer | À compléter — relecture humaine requise |
| Classification / Classification | Interne — données fictives, preuves caviardées |
| Référence d'autorisation / Authorization ref | `LAB-NATIVE-2026-11-07` |
| Outil / Tool | SupaRalph 0.2.0 |
| Commit de référence / Reference commit | `26f263a` (lab + preuves ; le présent rapport est ajouté au commit suivant) |

> **Périmètre exact / Exact scope :** ce rapport ne couvre **pas** un projet
> Supabase cloud et **pas** GoTrue. Il couvre la couche RLS/PostgREST d'un lab
> local, avec des données fictives. Les scénarios d'acceptation serveur de JWT
> forgés ne sont pas revendiqués.

---

## 1. Synthèse exécutive / Executive summary

### 1.1 FR — 5 phrases maximum

L'audit du lab RLS natif SupaRalph a confirmé **deux vulnérabilités par
exploitation HTTP** : `public.secrets` est lisible sans RLS par la clé anon
(HTTP 200, 3 secrets canaris) et `public.internal_notes` est lisible via une
policy `using (true)` (HTTP 200, 4 notes). La première est classée **critique
par jugement analyste** (secrets de service), la seconde **élevée**. Les
contrôles négatifs sont corrects : `admin_vault` refuse la clé anon (HTTP 401)
et une écriture canari bornée sur `scan_canaries` est possible (HTTP 201), sans
écriture destructive. Réserve majeure : le lab ne contient pas GoTrue et aucun
projet Supabase cloud n'a été testé ; l'acceptation serveur de JWT forgés
(`alg=none`, confusion HS/RS) n'est donc pas affirmée.

**Verdict / Verdict :** MAJEUR / MAJOR
**Findings confirmés / Confirmed findings :** 2 · **Critiques / Critical :** 1 · **Élevés / High :** 1
**Priorité n°1 / Top priority :** activer RLS sur `public.secrets`, révoquer `anon`, puis rotation des secrets réels
**Réserve / Caveat :** lab natif sans GoTrue ; aucune preuve d'acceptation serveur de JWT forgés

### 1.2 EN — 5 sentences maximum

The SupaRalph native RLS lab audit confirmed **two vulnerabilities through HTTP
exploitation**: `public.secrets` is readable without RLS by the anon key
(HTTP 200, 3 canary secrets), and `public.internal_notes` is readable through a
`using (true)` policy (HTTP 200, 4 notes). The first is rated **critical by
analyst judgment** (service secrets); the second is **high**. Negative controls
behaved correctly: `admin_vault` rejects the anon key (HTTP 401), and a bounded
canary write on `scan_canaries` succeeds (HTTP 201), with no destructive write.
Major caveat: the lab has no GoTrue and no Supabase cloud project was tested, so
server-side acceptance of forged JWTs (`alg=none`, HS/RS confusion) is not
claimed.

---

## 2. Périmètre et autorisation / Scope and authorization

### 2.1 Cibles autorisées / Authorized targets

| # | Cible / Target | Type | Environnement | Autorisation / Authorization | Fenêtre / Window |
|---|---|---|---|---|---|
| 1 | `127.0.0.1:54321` (proxy `/rest/v1` → PostgREST `54322`) | PostgREST / couche compatible Supabase | LAB local | `LAB-NATIVE-2026-11-07` | 2026-11-07 17:46–17:47 CET |

**Source de vérité / Source of truth :** `lab/postgrest-native/scope.txt` — toute
cible absente est refusée par le backend avec HTTP 403 **avant** le premier
paquet réseau. Le backend d'audit écoute sur `127.0.0.1:8010` ; c'est l'outil,
pas une cible.

### 2.2 Exclusions / Out of scope

- Aucun projet Supabase cloud, aucun domaine tiers, aucun service public.
- Aucun endpoint GoTrue/Auth : les scénarios d'acceptation serveur de JWT ne sont
  pas testés.
- Aucun test de déni de service, aucune charge lourde, aucune ingénierie sociale.
- Aucune écriture destructive (`DROP`, `DELETE`, `UPDATE`) ; seule une écriture
  canari réversible et bornée a été autorisée.
- Aucune donnée personnelle réelle : emails `@lab.example`, secrets canaris.

### 2.3 Règles d'engagement / Rules of engagement

| Règle / Rule | Engagement |
|---|---|
| Lecture d'abord / Read-only first | Tous les scans sont des `GET` ; une seule écriture canari bornée |
| Pas de déni de service / No DoS | Aucun flood, aucune charge lourde |
| Secrets / Secrets | Jamais persistés, jamais loggés, jamais envoyés au LLM |
| Preuves / Evidence | Requête + réponse capturées, horodatées, caviardées |
| Logs / Logs | Logs serveur normaux, aucune dissimulation |
| Arrêt / Stop condition | Toute cible hors scope ou tout incident ⇒ arrêt immédiat |
| Contact / Contact | Équipe SupaRalph — lab local uniquement |

### 2.4 Déclaration d'autorisation / Authorization statement

Lab auto-hébergé par l'équipe SupaRalph, sur la boucle locale uniquement, pour
une démonstration académique. Référence `LAB-NATIVE-2026-11-07`. Aucune cible
tierce n'a été contactée. / Self-hosted lab by the SupaRalph team, loopback
only, for an academic demonstration. Reference `LAB-NATIVE-2026-11-07`. No
third-party target was contacted.

---

## 3. Méthodologie / Methodology

### 3.1 Phases

| Phase | Contenu | Preuve produite |
|---|---|---|
| 1. Cadrage / Scoping | cible locale, autorisation, exclusions, règles | `lab/postgrest-native/scope.txt`, §2 |
| 2. Lab natif / Native lab | PostgreSQL 16.4, PostgREST 16.5, rôles `anon`/`authenticated`/`authenticator`, `auth.role()`/`auth.uid()`, policies, seed | `bootstrap.sql`, `postgrest.conf` |
| 3. JWT anon de lab / Lab anon JWT | JWT HS256 `role=anon`, secret de lab jetable | `.run/anon.jwt` (gitignoré, jamais commité) |
| 4. Sonde RLS / RLS probe | 4 `GET` + 1 `POST` canari borné via le proxy `/rest/v1` | `docs/evidence/native-lab-2026-11-07/http/` |
| 5. Corrélation backend / Backend correlation | `POST /scan/rls` sur `secrets`, `internal_notes`, `admin_vault` ; SQLite ; rapports Markdown | `docs/evidence/native-lab-2026-11-07/backend/` |
| 6. Synthèse / Synthesis | heuristique hors-ligne (CrewAI/LLM non disponibles sans clé) | `synthesis` dans les rapports backend |
| 7. Revue / Review | relecture humaine, chasse aux faux positifs | **à compléter** (§9) |

### 3.2 Outils / Tools

| Outil / Tool | Usage | Version |
|---|---|---|
| SupaRalph | orchestration, scope, preuves, rapport | 0.2.0 |
| PostgreSQL | moteur RLS | 16.4 (binaires portables) |
| PostgREST | API REST au-dessus de PostgreSQL | 16.5 |
| Proxy `rest_proxy.py` | préfixe `/rest/v1` comme la passerelle Supabase (Kong) | Python 3.12 |
| FastAPI / Python | backend d'analyse | Python 3.12, FastAPI 0.162 |
| curl / PowerShell | capture et reproduction manuelle | curl.exe Windows, PowerShell 5.1 |
| Docker | **absent** de l'environnement | non utilisé |
| Navigateur / Browser | vérification UI | non requis pour ce rapport |

### 3.3 Standard de preuve / Evidence standard

Chaque finding confirmé contient :

1. la requête HTTP exacte (méthode, chemin, en-têtes utiles) ;
2. la réponse HTTP exacte (statut, en-têtes, corps tronqué) ;
3. l'horodatage et l'identifiant de preuve ;
4. les données sensibles caviardées (`<anon JWT>`, emails `@lab.example`) ;
5. la référence de la cible dans `scope.txt`.

Un finding sans réponse capturée est classé **observation** et n'entre pas dans
le décompte des vulnérabilités confirmées. Un `200 + []` PostgREST est classé
**inconclusif**, jamais « pass ».

---

## 4. Synthèse des résultats / Findings summary

### 4.1 Décompte / Counts

| Sévérité / Severity | Confirmés / Confirmed | Observations | Total |
|---|---:|---:|---:|
| Critique / Critical | 1 | 0 | 1 |
| Élevé / High | 1 | 0 | 1 |
| Moyen / Medium | 0 | 0 | 0 |
| Faible / Low | 0 | 0 | 0 |
| Info | 0 | 0 | 0 |
| Pass (contrôle vérifié) | 2 | — | 2 |
| **Total** | **2** | **1** | **3** |

L'observation correspond à `profiles` : lecture publique **volontaire** du lab,
documentée en §5.5, pas un finding. Les deux « pass » sont `admin_vault` (401) et
l'écriture canari bornée (201).

### 4.2 Barème CVSS simplifié / Simplified CVSS scale

| Niveau | Score | Signification | Délai conseillé |
|---|---|---|---|
| Critique / Critical | 9.0–10.0 | exploitation triviale, impact total | immédiat (≤ 48 h) |
| Élevé / High | 7.0–8.9 | exploitation réaliste, impact majeur | ≤ 7 jours |
| Moyen / Medium | 4.0–6.9 | conditions particulières, impact limité | ≤ 30 jours |
| Faible / Low | 0.1–3.9 | impact marginal, défense en profondeur | ≤ 90 jours |
| Info | 0.0 | observation, pas une vulnérabilité | selon contexte |
| Pass | — | contrôle vérifié, bonne pratique | maintenir |

**Avertissement :** ce score est une **simplification documentée** pour le jury.
Il ne remplace pas un vecteur CVSS v3.1 complet (`AV/AC/PR/UI/S/C/I/A`) ni une
analyse de risque métier.

### 4.3 Top 3 des risques / Top 3 risks

1. **Secrets de service exposés** — la clé anon publique lit `public.secrets` ;
   dans un projet réel, compromission des intégrations (Stripe, SendGrid, JWT
   admin) et rotation d'urgence — finding **RLS-001**.
2. **Notes internes exposées** — informations opérationnelles (comptes, dates de
   rotation, endpoints) utiles à un attaquant — finding **RLS-002**.
3. **Réserve, pas un finding** — l'acceptation serveur de JWT forgés n'a pas été
   testée (pas de GoTrue) ; un bypass d'authentification réel pourrait exister
   sans être couvert par ce rapport — voir §7.

Aucun troisième finding confirmé n'est revendiqué.

---

## 5. Findings détaillés / Detailed findings

### 5.1 RLS-001 — `secrets` lisible par la clé anon / `secrets` readable with the anon key

| Champ / Field | Valeur / Value |
|---|---|
| Sévérité / Severity | **CRITIQUE** (jugement analyste ; le backend classe `high` par défaut) |
| CVSS simplifié | 9.1 — lecture distante, complexité faible, aucun privilège, confidentialité totale |
| CWE | CWE-284 — Improper Access Control ; CWE-732 — Incorrect Permission Assignment |
| Composant / Component | Table `public.secrets` / PostgREST |
| Statut / Status | **CONFIRMÉ PAR EXPLOITATION** (lab) |
| Cible / Target | `127.0.0.1:54321` (scope : `lab/postgrest-native/scope.txt`) |
| Preuve / Evidence ID | `RLS-001` — `http/secrets.response.http` |
| Date / Date | 2026-11-07 17:46:53 CET |

**Description (FR).** La table `public.secrets` a RLS **désactivée** et un grant
`SELECT` accordé à `anon`. La clé anon est publique par conception (elle est
envoyée au navigateur) ; sans RLS, elle lit donc toute la table. Le lab contient
trois valeurs canaris qui imitent des secrets de service (`jwt_admin`, `stripe`,
`sendgrid`).

**Description (EN).** `public.secrets` has RLS **disabled** and a `SELECT` grant
for `anon`. The anon key is public by design (shipped to the browser); without
RLS it reads the whole table. The lab holds three canary values mimicking
service secrets (`jwt_admin`, `stripe`, `sendgrid`).

**Preuve HTTP / HTTP proof**

```http
GET http://127.0.0.1:54321/rest/v1/secrets?select=*&limit=3
Authorization: Bearer <anon JWT>
Accept: application/json
```

> Le backend SupaRalph envoie en plus l'en-tête `apikey: <anon JWT>`
> (convention Supabase) ; son rapport (`backend/report-secrets.md`) confirme le
> même verdict `open` avec 3 lignes. La paire requête/réponse ci-dessus est
> celle de la capture manuelle, sans header supplémentaire.

```http
HTTP/1.1 200 OK
Date: Sat, 07 Nov 2026 16:46:53 GMT
Server: postgrest/16.5
Content-Range: 0-2/*
Content-Location: /rest/v1/secrets?limit=3&select=%2A
Content-Type: application/json; charset=utf-8
Vary: Accept, Prefer, Range
Content-Length: 356

[{"id":1,"service":"jwt_admin","value":"CANARY-RLS-SECRET-JWT-003","created_at":"2026-11-07T17:36:07.143566+01:00"},
 {"id":2,"service":"stripe","value":"CANARY-RLS-SECRET-STRIPE-001","created_at":"2026-11-07T17:36:07.143566+01:00"},
 {"id":3,"service":"sendgrid","value":"CANARY-RLS-SECRET-SENDGRID-002","created_at":"2026-11-07T17:36:07.143566+01:00"}]
```

**Données extraites (caviardées) / Extracted data (redacted) :**
`jwt_admin → CANARY-RLS-SECRET-JWT-003`, `stripe → CANARY-RLS-SECRET-STRIPE-001`,
`sendgrid → CANARY-RLS-SECRET-SENDGRID-002`. Valeurs fictives de lab, aucune
credential réelle.

**Impact (FR).** Toute personne disposant de la clé anon (publique) peut lire les
secrets de service. Dans un projet réel : abus des API tierces, usurpation
d'identité de service, pivot vers d'autres systèmes, violation de
confidentialité. Ici, l'impact est démontré sur des canaris, pas sur des secrets
réels.

**Impact (EN).** Anyone with the anon key (public) can read service secrets. In
a real project: third-party API abuse, service impersonation, pivot to other
systems, confidentiality breach. Here the impact is demonstrated on canaries,
not real secrets.

**Probabilité / Likelihood.** **Certaine** — un seul `GET` non authentifié, sans
condition particulière, suffit.

**Remédiation / Remediation (FR).** Activer RLS et révoquer les grants anon ;
restreindre l'accès au back-office ou à `service_role` ; rotation de tous les
secrets réels qui auraient pu être exposés.

```sql
alter table public.secrets enable row level security;
revoke all on public.secrets from anon, authenticated;
-- Exemple de policy back-office (adapter au modèle de rôles réel) :
-- create policy secrets_backoffice_read on public.secrets
--   for select to authenticated using (auth.role() = 'authenticated' and ...);
```

**Remédiation / Remediation (EN).** Enable RLS and revoke anon grants; restrict
access to the back office or `service_role`; rotate every real secret that may
have been exposed.

**Vérification / Verification.** Rejouer le `GET` avec la clé anon : attendu
`401/403` (grant révoqué) ou `200 + []` sur un lab seedé — mais `200 + []` seul
est **inconclusif** ; préférer `401/403` et un test avec un rôle authentifié
non-admin.

**Références / References.** Supabase RLS — https://supabase.com/docs/guides/database/postgres/row-level-security ;
CWE-284 ; CWE-732 ; OWASP Authorization Cheat Sheet.

---

### 5.2 RLS-002 — `internal_notes` lisible via `using (true)` / `internal_notes` readable through `using (true)`

| Champ / Field | Valeur / Value |
|---|---|
| Sévérité / Severity | **ÉLEVÉ** |
| CVSS simplifié | 7.5 — lecture distante, complexité faible, aucun privilège, confidentialité élevée |
| CWE | CWE-284 — Improper Access Control ; CWE-732 |
| Composant / Component | Table `public.internal_notes` / PostgREST |
| Statut / Status | **CONFIRMÉ PAR EXPLOITATION** (lab) |
| Cible / Target | `127.0.0.1:54321` (scope : `lab/postgrest-native/scope.txt`) |
| Preuve / Evidence ID | `RLS-002` — `http/internal_notes.response.http` |
| Date / Date | 2026-11-07 17:46:53 CET |

**Description (FR).** RLS est activée, mais la policy
`internal_notes_public_read` utilise `for select using (true)` : elle autorise
toutes les lignes à tout le monde, y compris `anon`. « RLS activée » ne suffit
donc pas ; c'est la policy qui décide.

**Description (EN).** RLS is enabled, but the `internal_notes_public_read`
policy uses `for select using (true)`: it allows every row to everyone,
including `anon`. “RLS enabled” is not enough; the policy is what decides.

**Preuve HTTP / HTTP proof**

```http
GET http://127.0.0.1:54321/rest/v1/internal_notes?select=*&limit=10
Authorization: Bearer <anon JWT>
Accept: application/json
```

> Même remarque que §5.1 : le backend ajoute `apikey` ; la capture manuelle
> ci-dessus n'envoie que `Authorization` et `Accept`.

```http
HTTP/1.1 200 OK
Date: Sat, 07 Nov 2026 16:46:53 GMT
Server: postgrest/16.5
Content-Range: 0-3/*
Content-Location: /rest/v1/internal_notes?limit=10&select=%2A
Content-Type: application/json; charset=utf-8
Vary: Accept, Prefer, Range
Content-Length: 628

[{"id":1,"author":"system","content":"CANARY-RLS-SEED-001 — note interne de calibrage lab","created_at":"2026-11-07T17:36:07.141045+01:00"},
 {"id":2,"author":"alice","content":"Rotation des clés de seed prévue le 2026-11-15.","created_at":"2026-11-07T17:36:07.141045+01:00"},
 {"id":3,"author":"bob","content":"Le endpoint /rest/v1/internal_notes ne doit jamais être public.","created_at":"2026-11-07T17:36:07.141045+01:00"},
 {"id":4,"author":"system","content":"Le compte admin par défaut a été désactivé le 2026-10-01 — ne pas réactiver sans ticket ops-114.","created_at":"2026-11-07T17:36:07.141045+01:00"}]
```

**Données extraites (caviardées) / Extracted data (redacted) :** quatre notes
internes fictives : marqueur de calibration, date de rotation, avertissement sur
l'endpoint, désactivation d'un compte admin.

**Impact (FR).** Fuite d'informations opérationnelles : un attaquant apprend les
dates de rotation, les endpoints sensibles, l'état des comptes admin et les
procédures internes. Ces informations facilitent la préparation d'attaques
ciblées et augmentent le risque de contournement des contrôles.

**Impact (EN).** Operational information leak: an attacker learns rotation
dates, sensitive endpoints, admin account status and internal procedures. This
helps prepare targeted attacks and increases the risk of control bypass.

**Probabilité / Likelihood.** **Certaine** — un `GET` anon suffit.

**Remédiation / Remediation (FR).** Remplacer la policy permissive par une
policy liée au rôle ou à l'auteur ; révoquer `anon`.

```sql
drop policy if exists internal_notes_public_read on public.internal_notes;
revoke all on public.internal_notes from anon;
create policy internal_notes_authenticated_read on public.internal_notes
  for select to authenticated
  using (auth.role() = 'authenticated');  -- affiner selon le modèle auteur/admin
```

**Remédiation / Remediation (EN).** Replace the permissive policy with a
role- or author-scoped policy; revoke `anon`.

**Vérification / Verification.** Rejouer le `GET` anon : attendu `401/403`.
Tester ensuite un utilisateur authentifié non-admin : il ne doit voir que les
lignes autorisées (pas les quatre notes du lab).

**Références / References.** Supabase RLS ; CWE-284 ; CWE-732 ; OWASP
Authorization Cheat Sheet.

---

### 5.3 RLS-003 — `admin_vault` refuse la clé anon / `admin_vault` rejects the anon key

| Champ / Field | Valeur / Value |
|---|---|
| Sévérité / Severity | **PASS** (contrôle négatif) |
| CVSS simplifié | — |
| CWE | — |
| Composant / Component | Table `public.admin_vault` / PostgREST |
| Statut / Status | **CONTRÔLE VÉRIFIÉ** |
| Cible / Target | `127.0.0.1:54321` |
| Preuve / Evidence ID | `RLS-003` — `http/admin_vault.response.http` |
| Date / Date | 2026-11-07 17:46:53 CET |

**Description (FR).** `admin_vault` a RLS activée, une policy
`auth.role() = 'authenticated'` et **aucun grant anon** (révoqué). La clé anon
reçoit un refus explicite `401`, avec `permission denied for table admin_vault`.
C'est le comportement attendu : pas de `200 + []` ambigu.

**Description (EN).** `admin_vault` has RLS enabled, an
`auth.role() = 'authenticated'` policy and **no anon grant** (revoked). The anon
key gets an explicit `401` with `permission denied for table admin_vault`. This
is the expected behaviour: no ambiguous `200 + []`.

**Preuve HTTP / HTTP proof**

```http
GET http://127.0.0.1:54321/rest/v1/admin_vault?select=*&limit=3
Authorization: Bearer <anon JWT>
Accept: application/json
```

```http
HTTP/1.1 401 Unauthorized
Date: Sat, 07 Nov 2026 16:46:53 GMT
Server: postgrest/16.5
Content-Type: application/json; charset=utf-8
Proxy-Status: PostgREST; error=42501
WWW-Authenticate: Bearer
Content-Length: 95

{"code":"42501","details":null,"hint":null,"message":"permission denied for table admin_vault"}
```

**Lecture / Reading.** Contrôle **pass** : la révocation des grants produit un
refus explicite. Ce n'est pas un finding.

---

### 5.4 RLS-004 — écriture canari bornée / bounded canary write

| Champ / Field | Valeur / Value |
|---|---|
| Sévérité / Severity | **PASS** (contrôle d'écriture bornée) |
| CVSS simplifié | — |
| CWE | — |
| Composant / Component | Table `public.scan_canaries` / PostgREST |
| Statut / Status | **CONTRÔLE VÉRIFIÉ** |
| Cible / Target | `127.0.0.1:54321` |
| Preuve / Evidence ID | `RLS-004` — `http/canary_insert.response.http` |
| Date / Date | 2026-11-07 17:46:54 CET |

**Description (FR).** La seule écriture autorisée du lab est un `INSERT` dans
`scan_canaries`, avec une policy `marker like 'CANARY-RLS-%'`. L'insertion d'un
marqueur a renvoyé `201 Created` et une représentation JSON. Aucun `UPDATE`,
`DELETE` ou `DROP` n'a été exécuté.

**Description (EN).** The lab's only allowed write is an `INSERT` into
`scan_canaries`, with a `marker like 'CANARY-RLS-%'` policy. Inserting a marker
returned `201 Created` and a JSON representation. No `UPDATE`, `DELETE` or
`DROP` was executed.

**Preuve HTTP / HTTP proof**

```http
POST http://127.0.0.1:54321/rest/v1/scan_canaries
Authorization: Bearer <anon JWT>
Accept: application/json
Content-Type: application/json
Prefer: return=representation

{"marker":"CANARY-RLS-MANUAL-20261107-174653","note":"manual bounded lab canary"}
```

```http
HTTP/1.1 201 Created
Date: Sat, 07 Nov 2026 16:46:53 GMT
Server: postgrest/16.5
Content-Range: */*
Preference-Applied: return=representation
Content-Type: application/json; charset=utf-8
Vary: Accept, Prefer, Range
Content-Length: 138

[{"id":2,"marker":"CANARY-RLS-MANUAL-20261107-174653","note":"manual bounded lab canary","created_at":"2026-11-07T17:46:54.104205+01:00"}]
```

**Nettoyage / Cleanup :**

```sql
delete from public.scan_canaries where marker like 'CANARY-RLS-%';
```

**Lecture / Reading.** Contrôle **pass** : l'écriture est possible mais bornée
par la policy. Ce n'est pas un finding ; cela prouve qu'un canari réversible est
un standard de preuve acceptable, sans action destructive.

---

### 5.5 Observation — `profiles` en lecture publique volontaire / `profiles` intentionally public

| Champ / Field | Valeur / Value |
|---|---|
| Sévérité / Severity | **OBSERVATION** (pas un finding) |
| Composant / Component | Table `public.profiles` / PostgREST |
| Statut / Status | **CHOIX ASSUMÉ DU LAB** |
| Preuve / Evidence ID | `OBS-001` — `http/profiles.response.http` |
| Date / Date | 2026-11-07 17:46:53 CET |

**Description (FR).** `profiles` a RLS activée et une policy `using (true)`
**volontaire** pour la lecture publique. Le `GET` anon renvoie `200` et trois
profils (limite 3 ; quatre profils seedés). Ce n'est pas une faille dans ce lab :
c'est la cible « OK » de référence. Dans un projet réel, il faut confirmer que
cette lecture publique est voulue ; si les emails ou noms sont des données
personnelles, restreindre la policy.

**Description (EN).** `profiles` has RLS enabled and a **deliberate**
`using (true)` public-read policy. The anon `GET` returns `200` and three
profiles (limit 3; four seeded). This is not a vulnerability in this lab: it is
the reference “OK” target. In a real project, confirm that public read is
intended; if emails or names are personal data, restrict the policy.

**Preuve / Evidence.** `http/profiles.response.http` — `200`, 3 lignes,
`alice@lab.example`, `bob@lab.example`, `carol@lab.example`.

---

### 5.6 JWT — analyse locale, pas de preuve serveur / local analysis, no server proof

Le backend implémente des **contrôles JWT locaux** (format, `alg`, `kid`, `exp`,
signature HMAC si un secret est fourni, secrets faibles, algorithmes
asymétriques non vérifiés localement). Aucun token forgé n'a été envoyé à un
serveur d'authentification : le lab natif n'a **pas GoTrue**.
Les scénarios `alg=none`, confusion HS/RS et `sub` forgé restent donc des
**analyses locales** ou des travaux futurs, jamais des findings confirmés. Voir
§7 et `docs/M2-BACKEND-SPEC.md` §5 et §11.

---

## 6. Plan de remédiation / Remediation plan

| Priorité | Finding(s) | Action | Propriétaire | Délai | Vérification |
|---|---|---|---|---|---|
| P0 | RLS-001 | Activer RLS sur `secrets`, révoquer `anon`/`authenticated`, rotation des secrets réels | Équipe backend / Ops | ≤ 48 h | `GET` anon → `401/403` ; test rôle back-office |
| P1 | RLS-002 | Remplacer la policy `using (true)` par une policy rôle/auteur, révoquer `anon` | Équipe backend | ≤ 7 j | `GET` anon → `401/403` ; test utilisateur non-admin |
| P2 | Toutes tables | Audit `pg_policies` + grants, tests de non-régression RLS en CI | Équipe backend | ≤ 30 j | CI verte + revue des policies |
| P3 | JWT / cloud | Lab Supabase self-hosted avec GoTrue, tests `alg=none`/HS-RS, déploiement backend scope vide | Équipe sécurité | ≤ 90 j | Tokens forgés → `401` ; rapport mis à jour |

### 6.1 Quick wins (≤ 1 jour)

- Activer RLS sur `public.secrets` et révoquer les grants anon.
- Supprimer la policy `internal_notes_public_read` (`using (true)`).
- Vérifier qu'aucune table métier n'a de grant anon sans policy.
- Rotation des secrets réels si le schéma est déployé ailleurs.

### 6.2 Corrections structurelles

- Revue systématique des policies via `pg_policies` et des grants via
  `information_schema.role_table_grants`.
- Tests de non-régression RLS : `anon` ne lit que les tables publiques
  volontaires ; un utilisateur authentifié ne lit que ses lignes.
- Coffre-fort de secrets + rotation automatisée ; jamais de secret dans une
  table exposée par PostgREST.
- Déploiement backend avec `scope.prod.txt` vide par défaut (503 tant qu'aucune
  cible n'est autorisée).

### 6.3 Critères de clôture / Closure criteria

- [ ] Chaque finding P0/P1 a un test de vérification rejoué avec succès.
- [ ] Aucun secret réel n'apparaît dans une table exposée ni dans l'historique git.
- [ ] `scope.txt` et le rapport final sont archivés.
- [ ] Le client/jury signe la recette / The client/jury signs off.

---

## 7. Limites et honnêteté / Limitations and honesty

| Limite | Conséquence | Comment la lire |
|---|---|---|
| Lab natif ≠ Supabase cloud | policies/grants du lab, pas d'un projet réel | rejouer sur un projet dédié autorisé |
| Pas de GoTrue | acceptation serveur de `alg=none`/HS-RS non testée | analyse locale seulement, pas un finding |
| PostgREST 16.5 | messages/versions peuvent différer de Supabase | vérifier la version cible |
| Une table par scan backend | couverture partielle du schéma | lister les tables non testées |
| Échantillon limité (`limit=3`/`10`) | pas de garantie statistique | ne pas extrapoler |
| Lecture seule + un canari | pas de post-exploitation ni d'élévation | le risque réel peut être sous-estimé |
| Synthèse heuristique hors-ligne | pas de LLM/Groq/Gemini dans cette session | relecture humaine obligatoire |
| Sévérité backend `high` | `secrets` classé `high` par l'outil | critique = jugement analyste documenté |
| `profiles` public | choix volontaire du lab | ne pas le présenter comme une faille |
| Aucun cloud contacté | identifiants absents de la session | ne pas revendiquer un audit cloud |

**Ce que ce rapport ne dit pas / What this report does not say :** il ne garantit
pas l'absence de vulnérabilités non testées. Il documente ce qui a été testé,
comment, et avec quelles limites. Les données sont fictives ; les preuves sont
caviardées et reproductibles.

---

## 8. Annexes / Appendices

### A. `scope.txt` (extrait exact / exact excerpt)

```text
# ==========================================================================
# scope.txt — Lab PostgreSQL + PostgREST natif (local uniquement)
# ==========================================================================
# Cible d'entraînement : PostgREST sur la boucle locale.
# Aucune cible publique, aucun domaine tiers.
# ==========================================================================

http://127.0.0.1:54321
http://localhost:54321
127.0.0.1:54321
localhost:54321
```

### B. Matrice de tests / Test matrix

| # | Test | Cible | Résultat | Preuve |
|---|---|---|---|---|
| 1 | `GET /rest/v1/secrets` anon | `127.0.0.1:54321` | `200` + 3 lignes | `http/secrets.response.http` |
| 2 | `GET /rest/v1/internal_notes` anon | `127.0.0.1:54321` | `200` + 4 lignes | `http/internal_notes.response.http` |
| 3 | `GET /rest/v1/admin_vault` anon | `127.0.0.1:54321` | `401` | `http/admin_vault.response.http` |
| 4 | `POST /rest/v1/scan_canaries` canari | `127.0.0.1:54321` | `201` + 1 ligne | `http/canary_insert.response.http` |
| 5 | `GET /rest/v1/profiles` anon | `127.0.0.1:54321` | `200` + 3 lignes | `http/profiles.response.http` (observation) |
| 6 | `POST /scan/rls` backend `secrets` | backend `127.0.0.1:8010` | verdict `open` | `backend/scan-secrets.response.json` |
| 7 | `POST /scan/rls` backend `internal_notes` | backend `127.0.0.1:8010` | verdict `open` | `backend/scan-internal_notes.response.json` |
| 8 | `POST /scan/rls` backend `admin_vault` | backend `127.0.0.1:8010` | verdict `blocked` | `backend/scan-admin_vault.response.json` |
| 9 | Analyse JWT locale (contrôles multiples) | aucun serveur | non exécutée côté serveur | limite §7, non comptée |

### C. Glossaire / Glossary

| Terme | Définition |
|---|---|
| JWT | JSON Web Token — jeton signé, trois segments `header.payload.signature` |
| RLS | Row Level Security — policies PostgreSQL par ligne |
| PostgREST | couche REST automatique au-dessus de PostgreSQL (Supabase) |
| `anon` | clé publique Supabase, sans privilège utilisateur |
| `service_role` | clé serveur Supabase, contourne RLS — ne jamais exposer |
| CVSS | Common Vulnerability Scoring System |
| CWE | Common Weakness Enumeration |
| Canari | écriture réversible minimale pour prouver une faille d'écriture |
| Inconclusif | test qui ne permet ni de confirmer ni d'infirmer (`200 + []`) |

### D. Références / References

- OWASP JWT Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html
- Supabase RLS — https://supabase.com/docs/guides/database/postgres/row-level-security
- PostgREST — https://postgrest.org/en/stable/
- CVSS v3.1 — https://www.first.org/cvss/v3-1/specification-document
- NIST SP 800-115 — https://csrc.nist.gov/pubs/sp/800/115/final
- OWASP Juice Shop — https://owasp.org/www-project-juice-shop/
- CWE-284 — https://cwe.mitre.org/data/definitions/284.html
- CWE-732 — https://cwe.mitre.org/data/definitions/732.html

### E. Index des preuves / Evidence index

| ID | Fichier / capture | Date | Cible | Hash SHA-256 |
|---|---|---|---|---|
| RLS-001 | `http/secrets.response.http` | 2026-11-07 17:46:53 CET | `127.0.0.1:54321` | `d0e0d2ec1e403aace9044acd37309da1ecaa54da6553f6c0970b2bc459c7029d` |
| RLS-002 | `http/internal_notes.response.http` | 2026-11-07 17:46:53 CET | `127.0.0.1:54321` | `ba136c33d35908b161bc655b3935ac964ccc0ba786bd30aaf34c1a41d9d91af1` |
| RLS-003 | `http/admin_vault.response.http` | 2026-11-07 17:46:53 CET | `127.0.0.1:54321` | `9750036d72019678a364f8b4325370262a93e8da8ade7b605b1ac8307f2a136f` |
| RLS-004 | `http/canary_insert.response.http` | 2026-11-07 17:46:54 CET | `127.0.0.1:54321` | `057c22efb85100b8d202bbf26b7b978a38cfec704470e5ac60d4b6be8ecebeca` |
| OBS-001 | `http/profiles.response.http` | 2026-11-07 17:46:53 CET | `127.0.0.1:54321` | `0d385ff5b368d6e45db9d873b08494f050ef98163bc915e5e205ce556248d752` |
| SUM-001 | `http/SUMMARY.md` | 2026-11-07 17:46:54 CET | `127.0.0.1:54321` | `6547d1b89ee14885b1b2d6afd896392e88a60689ffee299e6a549a2a84ca721b` |
| RPT-001 | `backend/report-secrets.md` | 2026-11-07 16:47 UTC | `127.0.0.1:54321` | `c191c7c01274536a4d39943216321fa367c5f12abad2f4dfd9b618e9a5085fba` |
| RPT-002 | `backend/report-internal_notes.md` | 2026-11-07 16:47 UTC | `127.0.0.1:54321` | `032a6fb4e30d386aa69a7a9a1483005a9762fd1c4b4944c1d302c322042392e2` |
| RPT-003 | `backend/report-admin_vault.md` | 2026-11-07 16:47 UTC | `127.0.0.1:54321` | `5785053934e5c9ed689fee46abe5fd6731f14a52a580047a6c179f36fe7a6946` |

Liste complète et vérifiable : `docs/evidence/native-lab-2026-11-07/SHA256SUMS.txt`.

### F. Reproduction / Reproduction

```powershell
# 1) démarrer le lab (PostgreSQL + PostgREST portables requis)
cd lab/postgrest-native
.\start-lab.ps1

# 2) recapturer les preuves (dossier evidence/ gitignoré)
.\capture-evidence.ps1 -IncludeCanary

# 3) lancer le backend sur le scope du lab
$env:SCOPE_FILE = "$PWD\lab\postgrest-native\scope.txt"
$env:SUPARALPH_DB = "$env:TEMP\suparalph-lab.db"
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8010

# 4) rejouer un scan RLS (voir lab/postgrest-native/README.md §5)
```

---

## 9. Attestation / Sign-off

**Auditeur / Auditor**

Nom : Équipe SupaRalph · Date : 2026-11-07 · Signature : ____________________

**Relecteur / Reviewer**

Nom : À compléter · Date : ____________ · Signature : ____________________

**Client / Client**

Nom : À compléter · Date : ____________ · Signature : ____________________

**Mention / Statement :** les tests ont été réalisés dans le périmètre autorisé
décrit en §2, en lecture seule (hors un canari réversible borné), sans
dissimulation de logs. Les preuves sont conservées et disponibles dans
`docs/evidence/native-lab-2026-11-07/`. / Tests were performed within the
authorized scope in §2, read-only (except one bounded reversible canary),
without hiding logs. Evidence is retained in `docs/evidence/native-lab-2026-11-07/`.

---

## 10. Checklist avant remise / Pre-delivery checklist

- [x] Tous les champs de modèle ont été remplacés.
- [x] Chaque finding confirmé a une preuve HTTP complète.
- [x] Les observations sont étiquetées comme telles (`profiles`).
- [x] Les secrets et données personnelles sont caviardés (JWT jamais persisté).
- [x] Le décompte §4 correspond aux findings §5.
- [x] Le plan §6 a un propriétaire et un délai par action.
- [x] Les limites §7 sont explicites.
- [x] `scope.txt` en annexe correspond au périmètre réel.
- [ ] Le rapport est relu par une deuxième personne.
- [ ] Les signatures §9 sont présentes.
