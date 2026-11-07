# Lab PostgreSQL + PostgREST natif (sans Docker)

**But :** exécuter un lab RLS réel quand Docker n'est pas disponible, avec la
même brique que Supabase : **PostgreSQL + PostgREST**. Ce lab prouve le
mécanisme RLS/PostgREST (lecture anon, policy permissive, refus de grant),
pas le comportement de GoTrue ni d'un projet Supabase cloud.

> **Honnêteté :** ce n'est pas un projet Supabase hébergé. GoTrue (Auth) est
> absent. Les scénarios JWT se limitent à ce que PostgREST vérifie réellement.
> Pour tester l'acceptation serveur de `alg=none` ou la confusion HS/RS, il
> faut un Supabase self-hosted ou un endpoint volontairement vulnérable.

---

## 1. Ce que le lab contient

| Table | Configuration | Résultat attendu avec le JWT anon |
|---|---|---|
| `secrets` | RLS **désactivée**, grant SELECT anon | `200` + 3 lignes `CANARY-RLS-SECRET-*` |
| `internal_notes` | RLS activée, policy `using (true)` | `200` + 4 lignes (dont `CANARY-RLS-SEED-001`) |
| `admin_vault` | RLS restrictive + grants anon révoqués | `401/403` |
| `profiles` | RLS activée, lecture publique volontaire | `200` + lignes (pas un finding) |
| `scan_canaries` | INSERT anon borné `CANARY-RLS-%`, lecture libre | `201` (option `-IncludeCanary`) |

Les données sont fictives (`@lab.example`). Le secret JWT est un secret de lab
jetable, jamais un secret réel.

---

## 2. Prérequis

- **PostgreSQL 16** (binaires portables, sans installeur) :
  `https://get.enterprisedb.com/postgresql/postgresql-16.4-1-windows-x64-binaries.zip`
  (~323 Mo, extraire l'archive, utiliser le dossier `pgsql\bin`).
- **PostgREST v16.5** (Windows x86-64) :
  `https://github.com/PostgREST/postgrest/releases/download/v16.5/postgrest-v16.5-windows-x86-64.zip`
  Le binaire dépend de `libpq.dll` et d'OpenSSL : le script ajoute le dossier
  `pgsql\bin` au `PATH` avant de le lancer.
- **Python du backend** : `backend\.venv\Scripts\python.exe` (PyJWT installé).
- Ports libres : **55432** (PostgreSQL), **54322** (PostgREST interne) et
  **54321** (proxy `/rest/v1`).

Exemple d'installation dans un dossier temporaire :

```powershell
$lab = "C:\Users\$env:USERNAME\AppData\Local\Temp\suparalph-pglab"
New-Item -ItemType Directory -Force -Path $lab | Out-Null
curl.exe -L -o "$lab\pg.zip" "https://get.enterprisedb.com/postgresql/postgresql-16.4-1-windows-x64-binaries.zip"
curl.exe -L -o "$lab\pgrst.zip" "https://github.com/PostgREST/postgrest/releases/download/v16.5/postgrest-v16.5-windows-x86-64.zip"
Expand-Archive "$lab\pgrst.zip" "$lab\pgrst" -Force
# PostgreSQL : 323 Mo ; tar.exe (bsdtar) est nettement plus rapide que Expand-Archive.
New-Item -ItemType Directory -Force -Path "$lab\pg" | Out-Null
tar.exe -xf "$lab\pg.zip" -C "$lab\pg"
$env:SUPARALPH_PGBIN = "$lab\pg\pgsql\bin"
$env:SUPARALPH_POSTGREST = "$lab\pgrst\postgrest.exe"
```

---

## 3. Démarrage

Depuis ce dossier :

```powershell
.\start-lab.ps1 -Reset
```

Le script :

1. initialise un cluster PostgreSQL dans `.data/` ;
2. démarre PostgreSQL sur `127.0.0.1:55432` ;
3. applique `bootstrap.sql` (rôles `anon`/`authenticated`/`authenticator`,
   compatibilité `auth.role()`/`auth.uid()`, tables, policies, seed) ;
4. démarre PostgREST (interne) sur `127.0.0.1:54322`, puis un proxy
   `/rest/v1` sur `http://127.0.0.1:54321` — même préfixe que la passerelle
   Supabase (Kong) ;
5. génère un JWT `role=anon` dans `.run/anon.jwt`.

`.data/` et `.run/` sont gitignorés.

---

## 4. Capture des preuves

```powershell
.\capture-evidence.ps1
# ou avec le canari d'écriture borné :
.\capture-evidence.ps1 -IncludeCanary
```

Chaque exécution crée `evidence/<horodatage>/` avec :

- `*.request.txt` — requête exacte (JWT caviardé) ;
- `*.request.json` — corps JSON envoyé pour les POST (canari) ;
- `*.headers.txt` — statut + en-têtes ;
- `*.body.json` — corps de réponse ;
- `*.response.http` — en-têtes + corps ;
- `SUMMARY.md` — tableau des verdicts.

Le script vérifie les attentes et sort en erreur si `secrets` ou
`internal_notes` ne renvoient pas `200 + lignes`, ou si `admin_vault` ne renvoie
pas `401/403`.

### Preuves archivées (2026-11-07)

La capture `20261107-174653` est archivée, caviardée et versionnée dans
[`docs/evidence/native-lab-2026-11-07/`](../../docs/evidence/native-lab-2026-11-07/README.md) :

| Sonde | HTTP | Lignes | Verdict |
|---|---:|---:|---|
| `secrets` | 200 | 3 | critique — RLS désactivée |
| `internal_notes` | 200 | 4 | élevé — policy `using (true)` |
| `admin_vault` | 401 | — | pass — refus anon |
| `scan_canaries` (POST) | 201 | 1 | pass — écriture bornée |
| `profiles` | 200 | 3 | observation — lecture publique volontaire |

Le rapport de jury rempli est dans
[`docs/RAPPORT-AUDIT-NATIVE-LAB.md`](../../docs/RAPPORT-AUDIT-NATIVE-LAB.md).

---

## 5. Intégration backend SupaRalph

Dans un terminal :

```powershell
$env:SCOPE_FILE = "$PWD\lab\postgrest-native\scope.txt"
$env:SUPARALPH_DB = "$env:TEMP\suparalph-lab.db"
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8010
```

Puis, avec le JWT anon du lab :

```powershell
$jwt = Get-Content ".\lab\postgrest-native\.run\anon.jwt" -Raw
$body = @{
  supabase_url = "http://127.0.0.1:54321"
  anon_key = $jwt
  table = "secrets"
  authorization_ref = "LAB-NATIVE-2026-11-07"
} | ConvertTo-Json -Compress
$payload = "$env:TEMP\scan-secrets.json"
[System.IO.File]::WriteAllText($payload, $body, (New-Object System.Text.UTF8Encoding($false)))

curl.exe -s -X POST http://127.0.0.1:8010/scan/rls `
  -H "Content-Type: application/json" `
  --data-binary "@$payload"
```

Répéter avec `internal_notes` (verdict `open`) et `admin_vault`
(verdict `blocked`). Le rapport Markdown est disponible via
`GET /report/{id}`.

> Le backend utilise le champ `anon_key` pour le header `Authorization`. Ici,
> la valeur est un JWT de lab signé avec le secret PostgREST — c'est le
> mécanisme attendu par PostgREST. Aucun secret réel n'est utilisé.

---

## 6. Arrêt et réinitialisation

```powershell
.\stop-lab.ps1                 # arrête le proxy, PostgREST + PostgreSQL
.\start-lab.ps1 -Reset         # repart d'une base propre
Remove-Item -Recurse -Force .data, .run, evidence   # nettoyage complet
```

> Le script arrête l'**arbre** de processus (`taskkill /T`) : le Python du venv
> lance un processus enfant qui garderait sinon les ports. Cycle validé le
> 2026-11-07 : démarrage scripté, sondes `200`/`200`/`401`, arrêt, ports
> `55432`/`54322`/`54321` libérés et aucun fichier PID résiduel.

---

## 7. Limites assumées

| Limite | Conséquence |
|---|---|
| Pas de GoTrue | les scénarios d'acceptation JWT côté Auth Supabase ne sont pas reproductibles |
| Pas de cloud Supabase | les policies et grants sont ceux du lab, pas ceux d'un projet réel |
| PostgREST v16 | les messages d'erreur peuvent différer de la version Supabase |
| Une table par scan backend | la couverture se fait table par table |
| Secret JWT de lab | ne jamais réutiliser ce secret ailleurs |

Ce lab **prouve** : la clé anon lit une table sans RLS, une policy
`using (true)` expose tout, un grant révoqué bloque réellement l'accès.
Ce lab **ne prouve pas** : une faille dans un projet Supabase cloud, ni
l'acceptation d'un token `alg=none` par GoTrue.
