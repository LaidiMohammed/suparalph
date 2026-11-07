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
| `secrets` (RLS désactivée) | **3 lignes lues — finding high** (scan #2) | 0 ligne — verdict `inconclusive` (scan #7) | open (scan #11) |
| `internal_notes` (policy `using(true)`) | **4 lignes lues — finding high** (scan #3) | 0 ligne — `inconclusive` (scan #8) | open (scan #12) |
| `admin_vault` (policy `authenticated`) | `blocked` — refusé (scan #4) | `blocked` (scan #9) | — |
| `profiles` (lecture publique voulue) | 200 + lignes — **attendu** (scan #5) | 200 + lignes — attendu (scan #10) | — |
| `scan_canaries` (INSERT borné) | `inconclusive` (200 + `[]`) (scan #6) | — | — |

> Rappel : avec PostgREST, une RLS qui filtre tout masque les lignes **sans** erreur HTTP (`200` + `[]`) — le verdict `inconclusive` n'est donc **pas** un pass/fail, c'est la lecture correcte de la réalité. Le passage 3/4 → 0 ligne après remédiation est la **preuve chiffrée** attendue pour le mémoire.

## Preuves HTTP (exemple, scan #2 — cible `secrets`)

```http
GET https://bcozhsavqkylczemeosr.supabase.co/rest/v1/secrets?select=*&limit=3
apikey: <clé anon> (non journalisée ici)
Authorization: Bearer <clé anon>

HTTP/1.1 200
[{"internal_id":…,"service":"stripe","value":"CANARY-RLS-SECRET-STRIPE-001"}, …]
```

Les preuves brutes (requête/réponse) sont persistées localement dans `backend/suparalph.db` (table `scans`, ids 2-12) — **jamais commitées**.

## Comment rejouer (ou reproduire ailleurs)

1. `suparalph-lab` est reproductible en ~2 minutes : **même spec** dans `supabase/migrations/20261107000001_lab_schema.sql` + `seed.sql` (ASCII pur), créer un projet, exécuter les deux, puis `GET` les tables.
2. Les ou les sondes canari (INSERT borné `CANARY-RLS-*`, table dédiée) n'ont **pas** été exécutées — elles exigent une autorisation écrite explicite de l'utilisateur du lab.
3. Pour la soutenance sans lab cloud : `scope.txt` accepte `localhost:54321` + Supabase CLI (Docker requis) — mêmes migrations, même protocole.

## Limites honnêtes

- `profiles: open` est **attendu** (public par conception) — le backend le signale `high` quand même (aucun contexte de politique publique n'est connu de la sonde) ; à corriger côté backend avec une whitelist de politiques publiques.
- L'analyse JWT en live (Groq) est vérifiée — voir `backend/README.md` § Synthèse IA.
- Le benchmark FP avant/après IA (Juice Shop) reste **non exécuté** — Docker absent de la machine d'écriture ; harnais vérifié contre stub (cf. `BENCHMARK.md`).
