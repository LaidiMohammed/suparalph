# SupaRalph — Rapport d'audit

- **Type** : RLS
- **Cible** : `http://127.0.0.1:54321`
- **Date** : 2026-11-07 16:47:27 UTC
- **Statut** : findings

> Périmètre : cette cible est déclarée dans `scope.txt` et auditée avec une autorisation écrite. Aucune donnée n'a été modifiée sans accord explicite (canaris réversibles uniquement).

## Findings

### 1. [HIGH] Table `internal_notes` lisible par la clé anon

PostgREST renvoie 3 ligne(s) en lecture anonyme sur `internal_notes`. La policy RLS est absente ou autorisée en lecture public — corrigez la policy et rejouez le scan.

**Preuve HTTP**

```http
GET http://127.0.0.1:54321/rest/v1/internal_notes?select=*&limit=3
apikey: <clé anon>
Authorization: Bearer <clé anon>

HTTP/1.1 200
[{"id":1,"author":"system","content":"CANARY-RLS-SEED-001 — note interne de calibrage lab","created_at":"2026-11-07T17:36:07.141045+01:00"}, 
 {"id":2,"author":"alice","content":"Rotation des clés de seed prévue le 2026-11-15.","created_at":"2026-11-07T17:36:07.141045+01:00"}, 
 {"id":3,"author":"bob","content":"Le endpoint /rest/v1/internal_notes ne doit jamais être public.","created_at":"2026-11-07T17:36:07.141045+01:00"}]
```

## Données brutes

```json
{
  "verdict": "open",
  "http_status": 200,
  "rows_read": 3,
  "authorization_ref": "LAB-NATIVE-2026-11-07",
  "proof": {
    "request": "GET http://127.0.0.1:54321/rest/v1/internal_notes?select=*&limit=3\napikey: <clé anon>\nAuthorization: Bearer <clé anon>",
    "response": "HTTP/1.1 200\n[{\"id\":1,\"author\":\"system\",\"content\":\"CANARY-RLS-SEED-001 — note interne de calibrage lab\",\"created_at\":\"2026-11-07T17:36:07.141045+01:00\"}, \n {\"id\":2,\"author\":\"alice\",\"content\":\"Rotation des clés de seed prévue le 2026-11-15.\",\"created_at\":\"2026-11-07T17:36:07.141045+01:00\"}, \n {\"id\":3,\"author\":\"bob\",\"content\":\"Le endpoint /rest/v1/internal_notes ne doit jamais être public.\",\"created_at\":\"2026-11-07T17:36:07.141045+01:00\"}]"
  },
  "synthesis": {
    "mode": "heuristic",
    "verdict": "majeur",
    "summary": "Audit RLS sur http://127.0.0.1:54321 — 1 finding(s) : 0 critique(s), 1 élevé(s), 0 moyen(s), 0 faible(s), 0 info. Point d'entrée prioritaire : « Table `internal_notes` lisible par la clé anon ». 1 finding(s) livré(s) avec preuve HTTP capturée. Synthèse heuristique hors-ligne — vérifiez la cible dans le lab avant de conclure en production.",
    "priorities": [
      "Table `internal_notes` lisible par la clé anon"
    ],
    "counts": {
      "critical": 0,
      "high": 1,
      "medium": 0,
      "low": 0,
      "info": 0,
      "pass": 0
    }
  }
}
```
