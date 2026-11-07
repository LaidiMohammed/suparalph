# Lab SupaRalph — Supabase volontairement vulnérable

*Labo d'entraînement pour l'audit RLS/JWT — **jamais** en production. Cibles déclarées dans `../scope.txt`.*

## Créer le lab (deux chemins)

### A. Sans Docker — projet cloud gratuit (recommandé si absent)

1. https://supabase.com → nouveau projet (ex. `suparalph-lab`) — la région importe peu.
2. Notez `https://<ref>.supabase.co` et les clés (Settings → API) dont la **clé `anon`**.
3. SQL Editor → coller `migrations/20261107000001_lab_schema.sql` → Run → vérifier les 5 tables (Table Editor).
4. SQL Editor → coller `seed.sql` → Run.
5. Dans `../scope.txt`, déclarer `https://<ref>.supabase.co` (une cible explicite — pas de wildcard).
6. Redémarrer le backend (SCOPE_FILE lu à chaque scan) et lancer la sonde :
   ```bash
   cd ../backend
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
   curl -X POST http://127.0.0.1:8000/scan/rls -H "Content-Type: application/json" \
     -d '{"supabase_url":"https://<ref>.supabase.co","anon_key":"<anon>","table":"secrets","authorization_ref":"LAB-2026-SOUPIARALPH-0001"}'
   ```

### B. Avec Docker — Supabase CLI local

```bash
supabase start          # applique migrations/ puis seed.sql
# URL locale : http://localhost:54321 — déjà déclaré dans ../scope.txt
```

## Résultat attendu avec la clé anon

| Table | Réponse | Verdict |
|---|---|---|
| `secrets` | 200 + 3 lignes `CANARY-RLS-SECRET-*` | 🔴 CRITIQUE (analyste) — RLS désactivée ; le backend générique renvoie `high`, l'escalade est humaine |
| `internal_notes` | 200 + 4 lignes (dont CANARY-RLS-SEED-001) | 🟠 HIGH — policy `using (true)` |
| `admin_vault` | 401/403 (grants anon révoqués) | 🟢 OK — policy restrictive ; sans révocation, un `200 + []` serait inconclusif |
| `profiles` | 200 + lignes | 🟢 attendu — lecture publique par conception |
| `scan_canaries` | INSERT borné autorisé (`CANARY-RLS-%`), lecture libre | 🟡 canari réversible |

Si `200` + `[]` sur `secrets` ou `internal_notes` : la table existe mais est **vide** — reseed (`seed.sql`) avant de conclure. Un `200` vide est un verdict *inconclusif*, jamais un pass.

## Canaris réversibles (la seule écriture autorisée)

UNIQUEMENT avec l'autorisation explicite de l'utilisateur du lab :

```sql
insert into public.scan_canaries (marker, note) values ('CANARY-RLS-2026-11-07-001', 'preuve d’écriture');
-- nettoyage complet :
delete from public.scan_canaries where marker like 'CANARY-RLS-%';
```

## Après l'audit

- Corriger dans un **fork** du lab : `alter table public.secrets enable row level security;` puis policy restrictive → rejouer → attendu `401/403`.
- Le finding « avant/après remédiation » est la démonstration pour le mémoire/la soutenance.
- Ce lab n'a de valeur que reproductible : garder ces 2 fichiers, changer les mots de passe du projet cloud après usage.
