# Lab SupaRalph — résultats 2026-11-07 (exécution complète via PAT)

*Exécuté par l'assistant avec le Personal Access Token fourni en session (jamais persisté, jamais loggé, jamais commité).*

## Contexte & arbitrage des slots gratuits

Supabase free = **2 projets actifs par compte** (`LaidiMohammed`). Ceux-ci étaient consommés par deux **projets clients** (`bon-prix-ruisseau` et `bendella-school`). Procédure imposée : on **n'accède jamais** à `bendella-school`. Le slot de `bon-prix-ruisseau` a été **libéré** (pause → `PAUSING` → `INACTIVE`, ~90 s, aucune donnée modifiée), puis :

1. Création de `suparalph-lab` (org perso `kdumlssflyuykuzdwyan`, région `eu-central-1`, plan `free`) — `ACTIVE_HEALTHY` immédiat, PostgreSQL 17.11, ref `bcozhsavqkylczemeosr` → `https://bcozhsavqkylczemeosr.supabase.co`
2. Application du schéma (`migrations/20261107000001_lab_schema.sql`, syntaxe corrigée `for select to anon using(true)`) + `seed.sql` — aucune erreur
3. Sondes RLS **avant** remédiation — voir tableau
4. Remédiation appliquée (RLS activée sur `secrets` + policy `authenticated`, policy `internal_notes` restreinte à `authenticated`)
5. Sondes **après** — voir tableau
6. **Revert** du schéma à l'état vulnérable (valeur démo/soutenance)
7. Réveil de `bon-prix-ruisseau` — **REFUSÉ par l'API** : `403 {"message":"…(2 project limit)…"}` — la limite s'applique aussi au réveil

**État final au 2026-11-07 (décision utilisateur : le client d'abord)** : `suparalph-lab` **supprimé** via API après écriture du rapport — `bon-prix-ruisseau` **restauré `ACTIVE_HEALTHY`** (options épuisées côté free : 2 slots, 2 clients). `bendella-school` intact tout du long. Le lab reste **reproductible en ~2 min** : mêmes `migrations/20261107000001_lab_schema.sql` + `seed.sql` (ASCII, syntaxe corrigée), créer un projet free, exécuter, puis les mêmes sondes — la commande exacte est dans `README-lab.md`. `scope.txt` a été nettoyé de l'URL du lab supprimé (aucune cible morte laissée).

## Résultats par table (sonde GET `/rest/v1/{table}?select=*&limit=3`, clé anon)

| Table (lab) | Avant remédiation | Après remédiation | Revert |
|---|---|---|---|
| `secrets` (RLS désactivée) | **3 lignes lues — finding high** (scan #2) | 0 ligne — verdict `inconclusive` (scan #7) | `open`, 3 lignes (scan #11) |
| `internal_notes` (policy `using(true)`) | **3 lignes lues — finding high** (scan #3 ; le seed contient 4 notes mais la sonde est limitée à 3) | 0 ligne — `inconclusive` (scan #8) | `open`, 3 lignes (scan #12) |
| `admin_vault` (policy `authenticated`) | `blocked` — refusé (scan #4) | `blocked` (scan #9) | — |
| `profiles` (lecture publique voulue) | 200 + lignes — **attendu** (scan #5) | 200 + lignes — attendu (scan #10) | — |
| `scan_canaries` (GET, aucun canari inséré) | `200 + []` — `inconclusive` (scan #6) | — | — |

> Rappel : avec PostgREST, une RLS qui filtre tout masque les lignes **sans** erreur HTTP (`200` + `[]`) — le verdict `inconclusive` n'est donc **pas** un pass/fail, c'est la lecture correcte de la réalité. Le passage **3 lignes → 0 ligne** après remédiation est la **preuve chiffrée** attendue pour le mémoire. La sonde backend utilise `limit=3` : elle ne prouve pas le nombre total de lignes ; le seed `internal_notes` en contient 4, mais seules 3 sont capturées.

## Journal des scans (extrait vérifiable de `backend/suparalph.db`)

| Scan | Table | Phase | HTTP | Lignes | Verdict |
|---:|---|---|---:|---:|---|
| #2 | `secrets` | avant | 200 | 3 | `open` |
| #3 | `internal_notes` | avant | 200 | 3 | `open` |
| #4 | `admin_vault` | avant | 401 | 0 | `blocked` |
| #5 | `profiles` | avant | 200 | 3 | `open` (attendu) |
| #6 | `scan_canaries` | avant | 200 | 0 | `inconclusive` |
| #7 | `secrets` | après remédiation | 200 | 0 | `inconclusive` |
| #8 | `internal_notes` | après remédiation | 200 | 0 | `inconclusive` |
| #9 | `admin_vault` | après remédiation | 401 | 0 | `blocked` |
| #10 | `profiles` | après remédiation | 200 | 3 | `open` (attendu) |
| #11 | `secrets` | revert | 200 | 3 | `open` |
| #12 | `internal_notes` | revert | 200 | 3 | `open` |

Le scan #1 est une analyse JWT locale (`token-local`), pas une sonde réseau. Les scans #2–#12 sont les **11 sondes RLS cloud**.

## Preuves HTTP (exemple, scan #2 — cible `secrets`)

```http
GET https://bcozhsavqkylczemeosr.supabase.co/rest/v1/secrets?select=*&limit=3
apikey: <clé anon> (non journalisée ici)
Authorization: Bearer <clé anon>

HTTP/1.1 200
[{"id":"<uuid>","service":"stripe","value":"CANARY-RLS-SECRET-STRIPE-001"}, …]
```

Les preuves brutes (requête/réponse) sont persistées localement dans `backend/suparalph.db` (table `scans`, ids 2–12) — **jamais commitées**. Le fichier est gitignoré ; aucune clé anon/JWT en clair n'a été trouvée dans les preuves (recherche de motifs `eyJ...`).

## Comment rejouer (ou reproduire ailleurs)

1. `suparalph-lab` est reproductible en ~2 minutes : **même spec** dans `supabase/migrations/20261107000001_lab_schema.sql` + `seed.sql` (ASCII pur), créer un projet, exécuter les deux, puis `GET` les tables.
2. Les sondes canari (INSERT borné `CANARY-RLS-*`, table dédiée) n'ont **pas** été exécutées — elles exigent une autorisation écrite explicite de l'utilisateur du lab. Le scan #6 est un `GET` qui renvoie `200 + []` : il ne prouve pas une écriture.
3. Pour la soutenance sans lab cloud : `scope.txt` accepte `localhost:54321` + Supabase CLI (Docker requis) — mêmes migrations, même protocole.

## Limites honnêtes

- `profiles: open` est **attendu** (public par conception) — le backend le signale `high` quand même (aucun contexte de politique publique n'est connu de la sonde) ; à corriger côté backend avec une whitelist de politiques publiques.
- **GoTrue / acceptation serveur de JWT forgés : non testé.** Le run cloud ne couvre que RLS/PostgREST ; les scénarios `alg=none`, confusion HS/RS et `sub` forgé restent des analyses locales.
- Le lab cloud a été **supprimé** après capture ; le rejeu nécessite un nouveau projet free (2 slots) et les migrations/seed. Les preuves ne sont plus interrogeables en ligne.
- L'état final des projets (suppression du lab, restauration de `bon-prix-ruisseau`) est **rapporté par l'opérateur** ; il n'a pas été revérifié ici sans PAT.
- L'analyse JWT en live (Groq) est vérifiée — voir `backend/README.md` § Synthèse IA.
- Le benchmark FP avant/après IA (Juice Shop) reste **non exécuté** — Docker absent de la machine d'écriture ; harnais vérifié contre stub (cf. `BENCHMARK.md`).
