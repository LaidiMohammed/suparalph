# SupaRalph — Rapport d'audit

- **Type** : RLS
- **Cible** : `http://127.0.0.1:54321`
- **Date** : 2026-11-07 16:47:28 UTC
- **Statut** : blocked

> Périmètre : cette cible est déclarée dans `scope.txt` et auditée avec une autorisation écrite. Aucune donnée n'a été modifiée sans accord explicite (canaris réversibles uniquement).

## Findings

_Aucun finding — sous réserve des limites de l'audit._

## Données brutes

```json
{
  "verdict": "blocked",
  "http_status": 401,
  "rows_read": 0,
  "authorization_ref": "LAB-NATIVE-2026-11-07",
  "proof": {
    "request": "GET http://127.0.0.1:54321/rest/v1/admin_vault?select=*&limit=3\napikey: <clé anon>\nAuthorization: Bearer <clé anon>",
    "response": "HTTP/1.1 401\n{\"code\":\"42501\",\"details\":null,\"hint\":null,\"message\":\"permission denied for table admin_vault\"}"
  },
  "synthesis": {
    "mode": "heuristic",
    "verdict": "clean",
    "summary": "Audit RLS sur http://127.0.0.1:54321 — 0 finding(s) : 0 critique(s), 0 élevé(s), 0 moyen(s), 0 faible(s), 0 info. Synthèse heuristique hors-ligne — vérifiez la cible dans le lab avant de conclure en production.",
    "priorities": [],
    "counts": {
      "critical": 0,
      "high": 0,
      "medium": 0,
      "low": 0,
      "info": 0,
      "pass": 0
    }
  }
}
```
