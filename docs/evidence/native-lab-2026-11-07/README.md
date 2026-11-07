# Preuves — lab RLS natif SupaRalph (2026-11-07)

Bundle **versionné** et **caviardé**, copié depuis
`lab/postgrest-native/evidence/20261107-174653/` (dossier local gitignoré).
Toutes les données sont fictives (`@lab.example`) ; les valeurs `CANARY-RLS-*`
sont des marqueurs de lab, pas des secrets réels.

## Environnement

| Composant | Version / rôle |
|---|---|
| PostgreSQL | 16.4, cluster local `127.0.0.1:55432` |
| PostgREST | 16.5, upstream `127.0.0.1:54322` |
| Proxy `/rest/v1` | Python 3.12, `127.0.0.1:54321` — même préfixe que la passerelle Supabase (Kong) |
| Rôles | `anon`, `authenticated`, `authenticator` + `auth.role()` / `auth.uid()` |
| Auth | **Pas de GoTrue** — aucune preuve d'acceptation serveur de JWT forgés |
| Cloud | **Aucun projet Supabase cloud** utilisé pour ces preuves |

## Résultats

| Sonde | HTTP | Lignes | Lecture |
|---|---:|---:|---|
| `GET /rest/v1/secrets` | 200 | 3 | RLS désactivée → **critique** (RLS-001) |
| `GET /rest/v1/internal_notes` | 200 | 4 | policy `using (true)` → **élevé** (RLS-002) |
| `GET /rest/v1/admin_vault` | 401 | — | refus anon correct → **pass** (RLS-003) |
| `POST /rest/v1/scan_canaries` | 201 | 1 | écriture canari bornée → **pass** (RLS-004) |
| `GET /rest/v1/profiles` | 200 | 3 | lecture publique volontaire → observation, pas un finding |

## Contenu

- `http/` — requêtes exactes (JWT remplacé par `<anon JWT>`), réponses HTTP
  complètes (en-têtes + corps) et corps JSON pour les six sondes ;
- `backend/` — réponses `POST /scan/rls` et rapports Markdown générés par
  SupaRalph 0.2.0 (synthèse heuristique hors-ligne) ;
- `SHA256SUMS.txt` — empreintes SHA-256 de tous les fichiers du bundle.

## Ce qui n'est pas dans ce dossier

- aucun JWT, aucune clé anon, aucun secret réel ;
- aucune trace réseau hors `127.0.0.1` ;
- aucune donnée personnelle réelle (emails `@lab.example` uniquement).

## Reproduction

```powershell
# 1) démarrer le lab (binaires PostgreSQL + PostgREST requis)
cd lab/postgrest-native
.\start-lab.ps1

# 2) recapturer les preuves (écrit dans evidence/<horodatage>/, gitignoré)
.\capture-evidence.ps1 -IncludeCanary

# 3) vérifier l'intégrité de ce bundle
cd ..\..\docs\evidence\native-lab-2026-11-07
Get-ChildItem -Recurse -File | Where-Object Name -ne "SHA256SUMS.txt" |
  ForEach-Object { "$((Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower())  $($_.FullName.Substring((Get-Location).Path.Length + 1).Replace('\','/'))" }
```

Le script de capture vérifie les attentes et sort en erreur si `secrets` ou
`internal_notes` ne renvoient pas `200 + lignes`, ou si `admin_vault` ne renvoie
pas `401/403`.
