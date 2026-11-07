# Preuves RLS - lab natif SupaRalph

- Date : 2026-11-07 17:46:54 +01:00
- Base : http://127.0.0.1:54321
- JWT : anon (role=anon, HS256, secret de lab)

| Sonde | HTTP | Lignes | Fichiers |
|---|---:|---:|---|
| secrets | 200 | 3 | secrets.body.json |
| internal_notes | 200 | 4 | internal_notes.body.json |
| admin_vault | 401 | - | admin_vault.body.json |
| profiles | 200 | 3 | profiles.body.json |
| canary_insert | 201 | 1 | canary_insert.body.json |
| canary_read | 200 | 2 | canary_read.body.json |

Lecture :
- secrets 200 + lignes => RLS desactivee : critique.
- internal_notes 200 + lignes => policy using(true) : eleve.
- admin_vault 401/403 => refus anon correct.
- profiles 200 => lecture publique volontaire du lab, pas un finding.
- canary_insert 201 => ecriture bornee prouvee (option -IncludeCanary).
