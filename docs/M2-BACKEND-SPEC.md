# SupaRalph — Spécification backend (Milestones 2 & 3)

**Version :** 2.1 — 7 novembre 2026.
**Périmètre :** API FastAPI d'audit JWT et RLS/PostgREST, application de `scope.txt`,
persistance SQLite, rapport Markdown, synthèse heuristique/LLM.
**Statut :** M2 livré (commit `909add2`), M3 implémenté (commit `3b5aafd`),
client front M4 livré (`lib/api.ts`, commit `3ddfefd`), déploiement HF Spaces à faire.
Lab Supabase livré (`supabase/`, commit `1fe51a0`), à exécuter et prouver.

> Ce document décrit le code **tel qu'il est**, pas une cible idéale. Les écarts
> connus sont listés en §11. Toute affirmation du rapport jury doit pouvoir être
> reliée à une route, un test ou un fichier de ce document.

---

## 1. Architecture

```
┌─────────────────────────────┐        HTTPS / JSON        ┌──────────────────────────────┐
│ Next.js 14 (Vercel)         │ ─────────────────────────► │ FastAPI (HF Spaces / local)   │
│ landing + console /fr/app   │ ◄───────────────────────── │ scope.txt · JWT · RLS · report│
└─────────────────────────────┘                            └───────────┬──────────────────┘
                                                                       │
                     ┌─────────────────────────────────────────────────┼──────────────────────┐
                     │                                                 │                      │
                     ▼                                                 ▼                      ▼
          ┌──────────────────┐                              ┌──────────────────┐   ┌──────────────────┐
          │ SQLite           │                              │ Supabase /       │   │ Groq / Gemini    │
          │ scans+findings   │                              │ PostgREST (lab)  │   │ (optionnel)      │
          │ (sans secret)    │                              │ GET lecture seule│   │ findings only    │
          └──────────────────┘                              └──────────────────┘   └──────────────────┘
```

**Flux d'un scan RLS :**

1. `_require_scope()` — `scope.txt` doit exister et être non vide (sinon 503).
2. `validate_target()` — refus 403 **avant** le premier paquet si hors périmètre.
3. `rls_probe()` — un seul `GET /rest/v1/{table}?select=*&limit=3`.
4. `save_scan()` — findings + preuve tronquée en SQLite (aucune clé, aucun token).
5. `POST /scans/{id}/synthesize` — CrewAI → LLM → heuristique.
6. `GET /report/{id}` — Markdown téléchargeable.

---

## 2. Contrats d'API

Base locale : `http://localhost:8000`. Documentation interactive : `/docs`.

### 2.1 `GET /health`

```json
{"status":"ok","service":"suparalph-backend","version":"0.2.0","scope_loaded":true}
```

`scope_loaded: false` signifie que `scope.txt` est absent ou vide : tous les scans
seront refusés (503). C'est volontaire — pas de périmètre, pas d'audit.

### 2.2 `POST /scan/jwt`

Analyse **locale** d'un token. Aucune requête réseau.

**Requête**

```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "secret": "optionnel — uniquement si vous possédez la clé HMAC"
}
```

**Réponse 200**

```json
{
  "id": 12,
  "kind": "jwt",
  "status": "findings",
  "target": "token-local",
  "created_at": 1762500000,
  "header": {"alg":"HS256","typ":"JWT"},
  "payload": {"sub":"u_0001","role":"authenticated","exp":1762503600},
  "alg": "HS256",
  "signature_verified": null,
  "findings": [
    {"severity":"info","title":"Signature non vérifiée (aucun secret)","detail":"...", "proof": null}
  ]
}
```

**Notes**

- `header` et `payload` sont renvoyés à l'appelant mais **jamais persistés**
  (la base ne stocke que `valid_format`, `alg`, `signature_verified`).
- Les findings JWT n'ont pas de `proof` HTTP : l'analyse est locale. Le rapport
  les présente comme analyse de token, pas comme exploitation serveur.
- `secret` n'est jamais loggé ni stocké ; il sert uniquement à `jwt.decode`.

### 2.3 `POST /scan/rls`

Sonde **lecture seule** d'une table Supabase via PostgREST.

**Requête**

```json
{
  "supabase_url": "http://localhost:54321",
  "anon_key": "eyJhbGciOiJIUzI1NiIs...",
  "table": "profiles",
  "authorization_ref": "LAB-2026-11-07 / autorisation interne"
}
```

**Réponse 200**

```json
{
  "id": 13,
  "kind": "rls",
  "status": "findings",
  "target": "http://localhost:54321",
  "created_at": 1762500100,
  "verdict": "open",
  "findings": [
    {
      "title": "Table `profiles` lisible par la clé anon",
      "severity": "high",
      "detail": "PostgREST renvoie 3 ligne(s) en lecture anonyme sur `profiles`...",
      "proof": {
        "request": "GET http://localhost:54321/rest/v1/profiles?select=*&limit=3\napikey: <clé anon>\nAuthorization: Bearer <clé anon>",
        "response": "HTTP/1.1 200\n[{\"id\":\"u_0001\",...}]"
      }
    }
  ]
}
```

**Erreurs**

| Code | Cas |
|---|---|
| 403 | cible hors `scope.txt` (`ScopeError`) |
| 422 | corps invalide (Pydantic), table non conforme, `authorization_ref` trop court |
| 503 | `scope.txt` absent ou vide |

**Important :** la réponse brute (tronquée à 2 000 caractères) est conservée comme
preuve, y compris les lignes échantillons. Sur un lab, c'est acceptable. Sur des
données réelles, prévoir un caviardage (voir §11, point 3).

### 2.4 `POST /scans/{scan_id}/synthesize`

**Réponse 200**

```json
{
  "id": 13,
  "target": "http://localhost:54321",
  "kind": "rls",
  "synthesis": {
    "mode": "heuristic",
    "verdict": "critique",
    "summary": "Audit RLS sur http://localhost:54321 — 2 finding(s) : 1 critique(s)...",
    "priorities": ["Table `sessions` lisible par la clé anon", "..."],
    "counts": {"critical":1,"high":1,"medium":0,"low":0,"info":0,"pass":0}
  }
}
```

Ordre de sélection :

1. **CrewAI** si `crewai` est installé **et** une clé LLM est présente.
2. **LLM direct** Groq (`GROQ_API_KEY`) puis Gemini (`GEMINI_API_KEY` / `GOOGLE_API_KEY`).
3. **Heuristique** déterministe hors-ligne (toujours disponible).

Le mode est toujours explicite : `crew-groq`, `crew-gemini`, `llm-groq`,
`llm-gemini` ou `heuristic`. Aucun verdict n'est inventé silencieusement.

### 2.5 `GET /scans` et `GET /scans/{id}`

`GET /scans` renvoie les 50 derniers scans (id, kind, target, created_at, status).
`GET /scans/{id}` renvoie le détail complet (result + findings). 404 si absent.

### 2.6 `GET /report/{id}`

Renvoie `text/markdown; charset=utf-8` avec
`Content-Disposition: attachment; filename="suparalph-scan-{id}.md"`.
Le rapport contient : type, cible, date, statut, avertissement de périmètre,
findings triés par sévérité, preuves HTTP, données brutes JSON.

---

## 3. Modèle de données (SQLite)

```sql
CREATE TABLE scans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL,              -- 'jwt' | 'rls'
    target TEXT NOT NULL,            -- 'token-local' ou URL normalisée
    created_at INTEGER NOT NULL,     -- epoch secondes
    status TEXT NOT NULL,            -- 'findings' | 'clean' | 'open' | 'blocked' | ...
    result_json TEXT NOT NULL        -- verdicts, flags, synthèse
);

CREATE TABLE findings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    scan_id INTEGER NOT NULL REFERENCES scans(id),
    severity TEXT NOT NULL,
    title TEXT NOT NULL,
    detail TEXT NOT NULL,
    proof_json TEXT                  -- requête/réponse HTTP tronquée, optionnelle
);
```

**Ce qui n'est jamais stocké :** token JWT, payload du token, clé anon, secret HMAC.
**Ce qui est stocké :** type, cible, date, statut, verdicts, compteur de lignes,
preuve HTTP (tronquée), référence d'autorisation.

Fichier par défaut : `backend/suparalph.db` (gitignoré). Surcharge : `SUPARALPH_DB`.

---

## 4. Application du périmètre (`scope.txt`)

### 4.1 Format accepté

| Forme | Exemple | Sémantique |
|---|---|---|
| Hôte exact | `localhost` | hôte exact, **tout port** |
| Hôte + port | `127.0.0.1:54321` | hôte **et** port exacts |
| Wildcard | `*.exemple.com` | domaine et sous-domaines (pas d'IP) |
| CIDR | `192.168.0.0/24` | toute IPv4 de la plage |
| URL complète | `https://lab.supabase.co` | schéma/chemin ignorés, hôte conservé |

Commentaires `#` et lignes vides ignorés. Les entrées sont normalisées en
minuscules. Les espaces dans la cible sont refusés.

### 4.2 Ordre des contrôles

```
target vide / espace ──► 403
schéma ≠ http(s)     ──► 403
hôte illisible       ──► 403
scope absent/vide    ──► 503
hôte hors scope      ──► 403   (avant tout paquet réseau)
sinon                ──► URL normalisée
```

### 4.3 Ce que le backend ne fait pas

- Pas de résolution DNS inverse pour « vérifier » l'appartenance.
- Pas de wildcard sur IP, pas de regex utilisateur.
- Pas de scan de sous-réseau : le CIDR autorise une cible, il ne la découvre pas.
- Pas de vérification cryptographique de l'autorisation : `authorization_ref`
  est une référence textuelle, pas une signature. La responsabilité légale
  reste humaine et documentée dans le rapport.

---

## 5. Analyse JWT — contrôles réellement implémentés

| # | Contrôle | Sévérité | Preuve |
|---|---|---|---|
| 1 | Format invalide (≠ 3 segments) | high | locale |
| 2 | Header/payload non décodable | high | locale |
| 3 | `alg=none` ou vide | **critical** | déclaration du token |
| 4 | `kid` suspect (`../`, `/etc/`, `'`, `"`, `--`, `;`, `sleep(`) | high | locale |
| 5 | `exp` absent | high | locale |
| 6 | `exp` expiré | medium | locale |
| 7 | `exp` non entier | medium | locale |
| 8 | Signature HS invalide (secret fourni) | **critical** | `jwt.decode` |
| 9 | Signature HS = secret du dictionnaire faible | **critical** | `jwt.decode` |
| 10 | HS sans secret fourni | info | aucune vérification |
| 11 | RS/ES/PS | info | vérification locale impossible sans clé publique |

**Dictionnaire de secrets faibles :** 19 valeurs (`secret`, `password`,
`changeme`, `suparalph`, `atelier`, etc.). Ce n'est **pas** un cracker : un
secret fort ou inconnu ne sera pas trouvé. Le rapport doit le dire.

**Honnêteté :** `alg=none` détecté = « ce token déclare ne pas être signé ».
Cela ne prouve pas que le serveur l'accepte. La confirmation serveur se fait
dans le lab (S3) avec une requête HTTP et une réponse 200.

---

## 6. Sonde RLS — matrice de verdicts

Requête unique :

```http
GET {supabase_url}/rest/v1/{table}?select=*&limit=3
apikey: <anon_key>
Authorization: Bearer <anon_key>
Accept: application/json
```

| Réponse | Verdict | Finding | Interprétation |
|---|---|---|---|
| `200` + lignes | `open` | **high par défaut** | la clé anon lit des données : RLS absente/permissive. Escalade en `critical` si les données sont sensibles (secrets, tokens, données personnelles) — décision humaine documentée. |
| `200` + `[]` | `inconclusive` | aucun | **ne prouve rien** : PostgREST renvoie 200 même filtré |
| `401` / `403` | `blocked` | aucun | lecture anonyme refusée : bon signe |
| `404` | `not_found` | aucun | table absente ou non exposée |
| autre | `unexpected` | aucun | à inspecter manuellement |
| réseau KO | `unreachable` | aucun | preuve = message d'erreur |

**Note de sévérité :** le backend ne connaît pas la sensibilité métier de la
table. Il renvoie `high` pour toute lecture anonyme réussie. Le lab `secrets`
est présenté comme **critique** dans le scénario de démonstration parce que son
contenu est sensible — l'escalade est une décision d'analyste, pas une sortie
automatique.

**Limites :**

- Une seule table par scan ; le catalogue complet se fait table par table.
- `select=*` peut exposer des colonnes sensibles dans la preuve (caviardage M4).
- Aucune écriture, aucun canari dans le backend actuel. Le finding RLS-003 du
  mock (INSERT anon) n'est **pas** reproductible par cette sonde.

---

## 7. Synthèse — pipeline et garanties

```
findings ──► CrewAI (si installé + clé) ──► parse ──► mode crew-*
                 │ échec / absent
                 ▼
             Groq (15 s, 2 tentatives) ──► parse JSON strict ──► mode llm-groq
                 │ échec / pas de clé
                 ▼
             Gemini (15 s) ──► parse JSON strict ──► mode llm-gemini
                 │ échec / pas de clé
                 ▼
             Heuristique déterministe ──► mode heuristic
```

**Données envoyées au LLM :** `severity`, `title`, `detail` tronqué à 300
caractères, booléen `evidence`, cible, type d'audit. **Jamais** de token, de clé,
d'email ou de ligne de base de données.

**Validation de sortie :** verdict ∈ {`critique`, `majeur`, `modere`, `faible`,
`clean`}, résumé ≥ 10 caractères, priorités ≤ 5. Tout JSON invalide ⇒ `None`
⇒ repli heuristique. Aucun verdict LLM non validé n'est affiché.

**Variables d'environnement :**

| Variable | Usage |
|---|---|
| `GROQ_API_KEY` | priorité 1 pour la synthèse LLM |
| `GEMINI_API_KEY` ou `GOOGLE_API_KEY` | priorité 2 |
| `SCOPE_FILE` | chemin du scope (défaut `../scope.txt`) |
| `SUPARALPH_DB` | chemin SQLite (défaut `backend/suparalph.db`) |

Aucun fichier `.env` n'est chargé automatiquement : exporter les variables dans
le shell ou les déclarer comme secrets HF Spaces.

---

## 8. Invariants de sécurité

1. **Périmètre avant réseau.** `validate_target()` est appelé avant `rls_probe()`.
2. **Lecture seule.** Une seule méthode HTTP sortante : `GET` (la sonde RLS).
3. **Zéro secret persisté.** Token, payload, clé anon et secret HMAC ne touchent
   jamais SQLite, les logs ou le LLM.
4. **Zéro secret dans les preuves.** La preuve RLS remplace la clé par
   `<clé anon>` ; la preuve JWT n'existe pas.
5. **Honnêteté des verdicts.** `200 + []` = inconclusif ; `alg=none` = déclaration.
6. **Pas de CORS ouvert.** Origines limitées à `localhost:3000` et
   `https://suparalph.vercel.app` (à rendre configurable en M4).
7. **Pas de dépendance LLM obligatoire.** Le backend fonctionne hors-ligne.

---

## 9. Tests

```bash
cd backend
.\.venv\Scripts\python.exe -m pytest -q
# 51 passed in ~3 s — aucun accès réseau
```

| Fichier | Couverture |
|---|---|
| `test_scope.py` | normalisation, hôte/port, wildcard, CIDR, hors scope, scope vide |
| `test_jwt_check.py` | format, `alg=none`, `kid`, `exp`, secret faible, signature |
| `test_rls_check.py` | 200+lignes, 200+vide, 401/403, 404, réseau KO (transport mocké) |
| `test_report.py` | contenu Markdown, tri des sévérités, preuve |
| `test_synthesis.py` | verdicts heuristiques, compteurs, priorités |
| `test_llm.py` | Groq/Gemini, JSON invalide, 500+retry, verdict invalide, sans clé |

Les tests réseau utilisent `httpx.MockTransport` : la CI ne contacte aucune cible.

---

## 10. Déploiement (M4)

**Cible :** Hugging Face Spaces — Docker, FastAPI, port **7860**.

```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
COPY scope.prod.txt ./scope.txt
ENV SCOPE_FILE=/app/scope.txt \
    SUPARALPH_DB=/tmp/suparalph.db
EXPOSE 7860
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "7860"]
```

**Règles :**

- `scope.prod.txt` ne contient que le lab Supabase (jamais un tiers).
- Clés LLM en **secrets HF**, jamais dans l'image.
- SQLite sur `/tmp` : historique perdu au redémarrage, acceptable pour la démo.
- Warm-up avant soutenance (le Space s'endort).
- CORS : garder `suparalph.vercel.app` + `localhost:3000`.
- Repli : backend local + tunnel, ou mode mock du front.

### 10.1 Client front (livré)

`lib/api.ts` branche la console sur le backend réel :

| Variable front | Rôle |
|---|---|
| `NEXT_PUBLIC_API_URL` | base FastAPI ; **absente ⇒ mode mock** (Vercel inchangé) |
| `NEXT_PUBLIC_RLS_TABLE` | table sondée par `/scan/rls` (défaut `secrets`, lab) |
| `NEXT_PUBLIC_AUTHORIZATION_REF` | référence d'autorisation ≥ 8 caractères, obligatoire en RLS réel |

Sémantique :

- `credType=jwt` → `POST /scan/jwt` avec le token ; la phase RLS passe à `done`
  sans finding.
- `credType=anon` → `POST /scan/rls` avec l'URL, la clé anon, la table et la
  référence ; la phase JWT passe à `done` sans finding.
- Mapping : `finding.proof` → `evidence` (preuve HTTP), CWE déduit du titre
  pour JWT, `CWE-862` pour RLS, `cvss: null`, `validated: true` pour RLS.
- En cas d'erreur backend, un finding `info` « Backend injoignable » affiche le
  message (403 hors scope, 503 scope absent, timeout).

**Limites restantes :** le backend renvoie du français, le client duplique
FR/EN ; CVSS et recommandations par finding ne sont pas encore mappés.

---

## 11. Écarts connus et reste à faire

### Lab Supabase livré

`supabase/` contient un schéma volontairement vulnérable (`secrets` RLS off,
`internal_notes` policy `using (true)`, `admin_vault` bloqué, `profiles`
lecture publique assumée, `scan_canaries` pour un canari manuel) et un seed
fictif. Il sert à prouver le **mécanisme** de la sonde RLS, pas à reproduire
littéralement chaque finding du catalogue mock.

### Écarts catalogue mock ↔ backend réel

| Finding mock | Backend M2/M3 | Statut |
|---|---|---|
| JWT-001 `alg=none` | détecte la déclaration, pas l'acceptation serveur | partiel — confirmation serveur self-hosted seulement |
| JWT-002 confusion HS/RS | non implémenté | à faire (lab self-hosted) |
| JWT-003 `sub` forgé | non implémenté (nécessite une route serveur vulnérable) | à faire |
| JWT-004 `exp/nbf` ignorés | détecte `exp` local, pas le comportement serveur | partiel |
| JWT-005 secret faible | dictionnaire de 19 secrets | partiel — pas d'estimation d'entropie |
| RLS-001 `profiles` lisible | la sonde prouve toute table `200 + lignes` ; le lab rend `profiles` public **volontairement** | exemple non reproduit tel quel — utiliser `secrets` |
| RLS-002 `sessions` lisible | table absente du lab livré ; la sonde est générique | preuve à produire sur une table seedée équivalente |
| RLS-003 INSERT anon | backend en lecture seule ; `scan_canaries` permet un INSERT manuel borné | non automatisé |
| RLS-004 `using(true)` | le lab `internal_notes` reproduit ; le backend prouve l'exposition, pas le texte de policy | partiel |
| RLS-005 `service_role` dans bundle | non implémenté | à faire |
| RLS-006 OpenAPI 27 tables | non implémenté | à faire |
| RLS-007 écriture refusée | `admin_vault` prouve un SELECT refusé ; pas de POST | partiel — pas de test d'écriture |

### Améliorations prioritaires

1. **Caviardage des preuves RLS** : masquer emails/IP avant persistance.
2. **`nbf` / `iat` futur** : le docstring l'annonce, le code ne le fait pas.
3. **Confusion HS/RS** : vérifier `alg` vs type de clé JWKS (lab uniquement).
4. **OpenAPI PostgREST** : `GET /rest/v1/` pour compter les tables exposées.
5. **CORS configurable** par variable d'environnement.
6. **Alignement bilingue + CVSS** des findings backend (le front attend FR/EN).
7. **Dockerfile + CI** : build, tests, image HF Spaces.
8. **Rate limit** par IP sur `/scan/rls` pour éviter les scans en boucle.
9. **Cohérence catalogue/lab** : le mock parle de `profiles`/`sessions`, le lab
   de `secrets`/`internal_notes` — documenter le mapping ou aligner les noms.

---

## 12. Runbook local (Windows PowerShell)

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Vérifier :

```powershell
curl.exe -s http://localhost:8000/health
curl.exe -s http://localhost:8000/scans
```

Scanner un JWT (remplacer par un token de **votre** lab) :

```powershell
curl.exe -s -X POST http://localhost:8000/scan/jwt `
  -H "Content-Type: application/json" `
  -d '{"token":"<jwt>"}'
```

Sonder le lab Supabase (clé anon de **votre** projet, table critique `secrets` ;
protocole complet : `../supabase/README-lab.md`) :

```powershell
curl.exe -s -X POST http://localhost:8000/scan/rls `
  -H "Content-Type: application/json" `
  -d '{"supabase_url":"http://localhost:54321","anon_key":"<anon>","table":"secrets","authorization_ref":"LAB-2026-11-07"}'
```

Synthétiser puis télécharger le rapport :

```powershell
curl.exe -s -X POST http://localhost:8000/scans/1/synthesize
curl.exe -s http://localhost:8000/report/1 -o rapport.md
```

---

> **Contrat de confiance :** toute cible est refusée avant le premier paquet si
> elle n'est pas dans `scope.txt`. Toute affirmation du rapport est soit une
> preuve HTTP, soit une observation explicitement étiquetée.
