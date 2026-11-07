# Documentation SupaRalph

Index des documents du projet. Tout ce qui est affirmé ici doit pouvoir être
relié au code, à un test ou à une preuve de lab.

| Document | À quoi il sert | Public |
|---|---|---|
| [`CYBERSECURITY-ROADMAP.md`](CYBERSECURITY-ROADMAP.md) | roadmap projet + plan d'étude 12 mois + sprint PFE 8 semaines | jury, étudiant |
| [`M2-BACKEND-SPEC.md`](M2-BACKEND-SPEC.md) | spécification du backend FastAPI (routes, scope, JWT, RLS, synthèse, limites) | jury technique, dev |
| [`RAPPORT-AUDIT-TEMPLATE.md`](RAPPORT-AUDIT-TEMPLATE.md) | template de rapport d'audit bilingue FR/EN, CVSS simplifié, preuves | jury, client |
| [`RAPPORT-AUDIT-NATIVE-LAB.md`](RAPPORT-AUDIT-NATIVE-LAB.md) | rapport rempli avec les preuves du lab RLS natif (2026-11-07) | jury, client |
| [`evidence/native-lab-2026-11-07/`](evidence/native-lab-2026-11-07/README.md) | bundle de preuves HTTP caviardées + rapports backend + SHA-256 | jury technique |

## Ordre de lecture conseillé

**Pour comprendre le projet en 10 minutes**

1. `README.md` à la racine — pitch, état, stack.
2. `CYBERSECURITY-ROADMAP.md` §2 — état réel des milestones.
3. `M2-BACKEND-SPEC.md` §2 — les routes et ce qu'elles prouvent.

**Pour évaluer la solidité technique**

1. `M2-BACKEND-SPEC.md` §4 (scope), §5 (JWT), §6 (RLS), §8 (invariants).
2. `M2-BACKEND-SPEC.md` §11 — écarts connus, sans langue de bois.
3. `backend/tests/` — 51 tests, zéro réseau.
4. `RAPPORT-AUDIT-NATIVE-LAB.md` §5 — preuves HTTP réelles du lab natif.
5. `evidence/native-lab-2026-11-07/` — captures brutes et empreintes SHA-256.

**Pour préparer la soutenance**

1. `CYBERSECURITY-ROADMAP.md` §3 (sprint), §9 (checklist et Q&A).
2. `RAPPORT-AUDIT-NATIVE-LAB.md` — rapport rempli pour le lab natif.
3. `lab/postgrest-native/README.md` — reproduction du lab sans Docker.
4. `lab/juice-shop/README.md` — démo Docker (non exécutée ici, Docker absent).

## Autres artefacts

| Chemin | Contenu |
|---|---|
| `../backend/` | API FastAPI M2/M3, 51 tests |
| `../supabase/` | lab Supabase volontairement vulnérable (schéma, seed, protocole) |
| `../lab/postgrest-native/` | lab PostgreSQL + PostgREST sans Docker (RLS, proxy `/rest/v1`, capture) |
| `../lab/juice-shop/` | lab Docker local + script de preuve |
| `../lib/api.ts` | client front réel (bascule mock/réel via `NEXT_PUBLIC_API_URL`) |
| `../scope.txt` | périmètre autorisé (source de vérité) |
| `../lib/mock/findings.ts` | catalogue de démonstration (12 findings) |

## Règle de vérité

Un document peut être en retard sur le code ; il ne doit jamais être en avance.
Si une fonctionnalité est planifiée mais non implémentée, elle est marquée
`⬜` ou « à faire », jamais présentée comme acquise.
