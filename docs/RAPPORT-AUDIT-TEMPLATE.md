# Rapport d'audit de sécurité — {{CLIENT}}
# Security audit report — {{CLIENT}}

**Projet :** {{PROJET}} · **Version du rapport :** {{VERSION}} · **Date :** {{DATE}}
**Auditeur :** {{AUTEUR}} · **Destinataire :** {{DESTINATAIRE}} · **Jury / Jury :** {{JURY}}
**Classification :** {{CONFIDENTIEL / INTERNE / PUBLIC}} · **Langue :** FR (EN en regard)

> **Mode d'emploi.** Remplacer tous les `{{...}}`. Supprimer les sections non
> applicables. Ne jamais inventer une preuve : un finding sans réponse HTTP
> capturée est une **observation**, pas une vulnérabilité confirmée. Les deux
> exemples de la §5 sont issus du catalogue de démonstration et doivent être
> remplacés par vos preuves de lab. Un exemple **rempli** avec de vraies preuves
> du lab natif est disponible dans
> [`RAPPORT-AUDIT-NATIVE-LAB.md`](RAPPORT-AUDIT-NATIVE-LAB.md).
>
> **How to use.** Replace every `{{...}}`. Delete non-applicable sections.
> Never invent evidence: a finding without a captured HTTP response is an
> **observation**, not a confirmed vulnerability. The two examples in §5 come
> from the demo catalogue and must be replaced by your lab evidence.

---

## 0. Fiche du rapport / Report metadata

| Champ / Field | Valeur / Value |
|---|---|
| Client / Client | {{CLIENT}} |
| Projet / Project | {{PROJET}} |
| Type d'audit / Audit type | Audit Supabase — JWT + RLS / Supabase audit — JWT + RLS |
| Environnement / Environment | {{LAB / STAGING / PRODUCTION}} |
| Dates / Dates | {{DEBUT}} → {{FIN}} |
| Version / Version | {{VERSION}} |
| Auteur / Author | {{AUTEUR}} |
| Relecteur / Reviewer | {{RELECTEUR}} |
| Classification / Classification | {{CONFIDENTIEL}} |
| Référence d'autorisation / Authorization ref | {{AUTH_REF}} |
| Outil / Tool | SupaRalph {{VERSION_OUTIL}} |
| Commit / Commit | `{{COMMIT}}` |

---

## 1. Synthèse exécutive / Executive summary

### 1.1 FR — 5 phrases maximum

{{Synthese : verdict global, nombre de findings confirmés, risque métier
principal, action prioritaire, réserve éventuelle. Exemple de structure :
« L'audit du projet X a confirmé N vulnérabilités, dont C critiques. La plus
grave permet à une clé publique de lire les données de tous les utilisateurs.
La correction prioritaire est d'activer RLS sur les tables profiles et sessions
avant toute mise en production. Les tests ont été réalisés en lecture seule sur
le périmètre autorisé, du ... au ... . »}}

**Verdict / Verdict :** {{CRITIQUE / MAJEUR / MODÉRÉ / FAIBLE / CLEAN}}
**Findings confirmés / Confirmed findings :** {{N}} · **Critiques / Critical :** {{C}} · **Élevés / High :** {{H}}
**Priorité n°1 / Top priority :** {{ACTION_1}}
**Réserve / Caveat :** {{LIMITE_PRINCIPALE}}

### 1.2 EN — 5 sentences maximum

{{Executive summary in English, mirroring the French version. Do not add new
claims that are not in the French text.}}

---

## 2. Périmètre et autorisation / Scope and authorization

### 2.1 Cibles autorisées / Authorized targets

| # | Cible / Target | Type | Environnement | Autorisation / Authorization | Fenêtre / Window |
|---|---|---|---|---|---|
| 1 | `{{HOST_1}}` | Supabase / PostgREST | {{LAB}} | {{AUTH_REF_1}} | {{DATE_1}} |
| 2 | `{{HOST_2}}` | Application web | {{LAB}} | {{AUTH_REF_2}} | {{DATE_2}} |

**Source de vérité / Source of truth :** `scope.txt` — toute cible absente est
refusée par le backend avec HTTP 403 **avant** le premier paquet réseau.

### 2.2 Exclusions / Out of scope

- {{EXCLUSION_1 — ex. comptes de production, données personnelles réelles}}
- {{EXCLUSION_2 — ex. tests de déni de service, ingénierie sociale}}
- {{EXCLUSION_3 — ex. post-exploitation, élévation de privilèges}}

### 2.3 Règles d'engagement / Rules of engagement

| Règle / Rule | Engagement |
|---|---|
| Lecture d'abord / Read-only first | Aucune écriture, sauf canari réversible explicitement autorisé |
| Pas de déni de service / No DoS | Aucun flood, aucune charge lourde |
| Secrets / Secrets | Jamais persistés, jamais loggés, jamais envoyés au LLM |
| Preuves / Evidence | Requête + réponse capturées, horodatées, caviardées |
| Logs / Logs | Les logs serveur sont normaux et conservés ; aucune dissimulation |
| Arrêt / Stop condition | Toute cible hors scope ou tout incident ⇒ arrêt immédiat |
| Contact / Contact | {{CONTACT_URGENCE}} |

### 2.4 Déclaration d'autorisation / Authorization statement

{{Phrase signée par le client : « Je confirme être propriétaire ou disposer
d'une autorisation écrite pour les cibles listées ci-dessus, pour la fenêtre
indiquée. » / Signed statement from the client.}}

---

## 3. Méthodologie / Methodology

### 3.1 Phases

| Phase | Contenu | Preuve produite |
|---|---|---|
| 1. Cadrage / Scoping | cibles, autorisation, exclusions, règles | `scope.txt`, §2 |
| 2. Analyse JWT / JWT analysis | format, `alg`, `kid`, `exp`, signature, secrets faibles | findings JWT + analyse locale |
| 3. Sonde RLS / RLS probe | `GET /rest/v1/{table}` avec clé anon, une table à la fois | requête/réponse HTTP |
| 4. Corrélation / Correlation | exposition des données, chemins d'attaque | findings, impact |
| 5. Synthèse / Synthesis | verdict, priorités, remédiation | §1, §6 |
| 6. Revue / Review | relecture humaine, chasse aux faux positifs | §7, signatures |

### 3.2 Outils / Tools

| Outil / Tool | Usage | Version |
|---|---|---|
| SupaRalph | orchestration, scope, preuves, rapport | {{VERSION_OUTIL}} |
| FastAPI / Python | backend d'analyse | {{VERSION_PY}} |
| curl / PowerShell | reproduction manuelle | {{VERSION_CURL}} |
| Docker | lab reproductible | {{VERSION_DOCKER}} |
| Navigateur / Browser | vérification UI | {{NAVIGATEUR}} |

### 3.3 Standard de preuve / Evidence standard

Chaque finding confirmé contient :

1. la requête HTTP exacte (méthode, chemin, en-têtes utiles) ;
2. la réponse HTTP exacte (statut, en-têtes, corps tronqué) ;
3. l'horodatage et l'identifiant de preuve ;
4. les données sensibles caviardées (`<clé anon>`, emails `a***@x`, IP `196.xx.xx.14`) ;
5. la référence de la cible dans `scope.txt`.

Un finding sans réponse capturée est classé **observation** et n'entre pas dans
le décompte des vulnérabilités confirmées.

---

## 4. Synthèse des résultats / Findings summary

### 4.1 Décompte / Counts

| Sévérité / Severity | Confirmés / Confirmed | Observations | Total |
|---|---:|---:|---:|
| Critique / Critical | {{C}} | {{C_OBS}} | {{C_TOT}} |
| Élevé / High | {{H}} | {{H_OBS}} | {{H_TOT}} |
| Moyen / Medium | {{M}} | {{M_OBS}} | {{M_TOT}} |
| Faible / Low | {{L}} | {{L_OBS}} | {{L_TOT}} |
| Info | {{I}} | {{I_OBS}} | {{I_TOT}} |
| Pass (contrôle vérifié) | {{P}} | — | {{P}} |
| **Total** | **{{T_CONF}}** | **{{T_OBS}}** | **{{T_TOT}}** |

### 4.2 Barème CVSS simplifié / Simplified CVSS scale

| Niveau | Score | Signification | Délai de correction conseillé |
|---|---|---|---|
| Critique / Critical | 9.0–10.0 | exploitation triviale, impact total | immédiat (≤ 48 h) |
| Élevé / High | 7.0–8.9 | exploitation réaliste, impact majeur | ≤ 7 jours |
| Moyen / Medium | 4.0–6.9 | conditions particulières, impact limité | ≤ 30 jours |
| Faible / Low | 0.1–3.9 | impact marginal, défense en profondeur | ≤ 90 jours |
| Info | 0.0 | observation, pas une vulnérabilité | selon contexte |
| Pass | — | contrôle vérifié, bonne pratique | maintenir |

**Avertissement :** ce score est une **simplification documentée** pour le jury.
Il ne remplace pas un vecteur CVSS v3.1 complet (`AV/AC/PR/UI/S/C/I/A`) ni une
analyse de risque métier. En cas de doute, afficher le vecteur et le justifier.

### 4.3 Top 3 des risques / Top 3 risks

1. **{{RISQUE_1}}** — {{IMPACT_1}} — finding {{ID_1}}
2. **{{RISQUE_2}}** — {{IMPACT_2}} — finding {{ID_2}}
3. **{{RISQUE_3}}** — {{IMPACT_3}} — finding {{ID_3}}

---

## 5. Findings détaillés / Detailed findings

> Copier le bloc 5.1 pour chaque finding. Les blocs 5.2 et 5.3 sont des
> **exemples de démonstration** : ils montrent le niveau de preuve attendu,
> mais leurs valeurs ne doivent pas être présentées comme des résultats réels.

### 5.1 Gabarit / Template

#### {{ID}} — {{TITRE_FR}} / {{TITRE_EN}}

| Champ / Field | Valeur / Value |
|---|---|
| Sévérité / Severity | {{CRITIQUE / ÉLEVÉ / MOYEN / FAIBLE / INFO}} |
| CVSS simplifié | {{SCORE}} ({{JUSTIFICATION_COURTE}}) |
| CWE | {{CWE}} |
| Composant / Component | {{COMPOSANT}} |
| Statut / Status | {{CONFIRMÉ PAR EXPLOITATION / OBSERVATION}} |
| Cible / Target | `{{HOST}}` (scope : `{{ENTREE_SCOPE}}`) |
| Preuve / Evidence ID | {{EVIDENCE_ID}} |
| Date / Date | {{DATE_HEURE}} |

**Description (FR).** {{Ce qui est vulnérable, où, pourquoi. Factuel, sans jargon inutile.}}

**Description (EN).** {{Same content in English.}}

**Preuve HTTP / HTTP proof**

```http
{{REQUETE_EXACTE}}
```

```http
{{REPONSE_EXACTE_TRONQUEE}}
```

**Données extraites (caviardées) / Extracted data (redacted) :**
`{{EXTRAIT_CAVIARDE}}`

**Impact (FR).** {{Confidentialité / intégrité / disponibilité ; utilisateurs touchés ; scénario concret.}}

**Impact (EN).** {{Same.}}

**Probabilité / Likelihood.** {{Certaine / probable / possible / faible}} — {{justification}}.

**Remédiation / Remediation (FR).** {{Action corrective précise, vérifiable.}}

**Remédiation / Remediation (EN).** {{Same.}}

**Vérification / Verification.** {{Commande ou test qui prouve la correction.}}

**Références / References.** {{OWASP, CWE, documentation Supabase}}.

---

### 5.2 EXEMPLE — JWT-001 : `alg:none` accepté par l'API / `alg:none` accepted by the API

> **Exemple de démonstration — à remplacer.** Issu du catalogue mock
> `lib/mock/findings.ts`, pas d'une preuve de votre lab.

| Champ / Field | Valeur / Value |
|---|---|
| Sévérité / Severity | **CRITIQUE** |
| CVSS simplifié | 9.8 — exploitation à distance, sans privilège, impact total |
| CWE | CWE-347 — Improper Verification of Cryptographic Signature |
| Composant | API Supabase / PostgREST |
| Statut | Confirmé par exploitation (lab) |
| Cible | `atelier-demo.supabase.co` |
| Preuve | `JWT-001` |

**Description (FR).** L'API accepte un JWT dont l'en-tête déclare `"alg":"none"`
et dont la signature est vide. Un attaquant forge n'importe quel `sub` et l'API
le traite comme authentifié.

**Description (EN).** The API accepts a JWT whose header declares `"alg":"none"`
with an empty signature. An attacker forges any `sub` and the API treats it as
authenticated.

**Preuve HTTP / HTTP proof**

```http
GET /rest/v1/rpc/get_full_profile HTTP/1.1
Host: atelier-demo.supabase.co
Authorization: Bearer eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJpc3MiOiJzdXBhYmFzZSIsInJvbGUiOiJzZXJ2aWNlX3JvbGUiLCJzdWIiOiJhZG1pbiJ9.
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

[{"sub":"admin","role":"service_role","email":"a*****@atelier.example"}]
```

**Impact.** Un attaquant non authentifié obtient les données d'un compte
administrateur et le rôle `service_role` — contournement total de l'authentification.

**Remédiation.** Épingler l'algorithme attendu côté serveur
(`algorithms: ['HS256']` ou JWKS strict), rejeter explicitement `none`, et
vérifier la signature avant toute lecture de claims.

**Vérification.** Rejouer la requête avec un token `alg:none` : attendu `401`,
pas `200`.

---

### 5.3 EXEMPLE — RLS-001 : `profiles` lisible avec la clé anon / `profiles` readable with the anon key

> **Exemple de démonstration — à remplacer.** Issu du catalogue mock
> `lib/mock/findings.ts`, pas d'une preuve de votre lab.

| Champ / Field | Valeur / Value |
|---|---|
| Sévérité / Severity | **CRITIQUE** |
| CVSS simplifié | 9.1 — accès distant, faible complexité, fuite de données personnelles |
| CWE | CWE-284 — Improper Access Control |
| Composant | Table `public.profiles` / PostgREST |
| Statut | Confirmé par exploitation (lab) |
| Cible | `atelier-demo.supabase.co` |
| Preuve | `RLS-001` |

**Description (FR).** La table `public.profiles` n'a aucune policy SELECT
restrictive : la clé anon (publique par définition) lit les emails, rôles et
métadonnées de tous les utilisateurs.

**Description (EN).** `public.profiles` has no restrictive SELECT policy: the
anon key (public by definition) reads emails, roles and metadata of every user.

**Preuve HTTP / HTTP proof**

```http
GET /rest/v1/profiles?select=id,email,role&limit=3 HTTP/1.1
Host: atelier-demo.supabase.co
apikey: <anon key>
Authorization: Bearer <anon key>
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

[{"id":"u_0001","email":"m*****@atelier.example","role":"customer"},
 {"id":"u_0002","email":"j*****@atelier.example","role":"admin"},
 {"id":"u_0003","email":"s*****@atelier.example","role":"customer"}]
```

**Impact.** Fuite de la base utilisateurs (emails, rôles), préparation d'attaques
ciblées, violation de confidentialité. Combinée à `sessions`, permet le profilage.

**Remédiation.** Activer RLS sur `profiles` et créer une policy
`using (auth.uid() = id)` pour SELECT/UPDATE. Révoquer la permission `anon`.

**Vérification.** Rejouer la requête avec la clé anon : attendu `401/403` ou
`[]` sur un lab seedé ; vérifier aussi qu'un utilisateur authentifié ne lit que
sa propre ligne.

---

## 6. Plan de remédiation / Remediation plan

| Priorité | Finding(s) | Action | Propriétaire | Délai | Vérification |
|---|---|---|---|---|---|
| P0 | {{ID}} | {{ACTION}} | {{OWNER}} | ≤ 48 h | {{TEST}} |
| P1 | {{ID}} | {{ACTION}} | {{OWNER}} | ≤ 7 j | {{TEST}} |
| P2 | {{ID}} | {{ACTION}} | {{OWNER}} | ≤ 30 j | {{TEST}} |
| P3 | {{ID}} | {{ACTION}} | {{OWNER}} | ≤ 90 j | {{TEST}} |

### 6.1 Quick wins (≤ 1 jour)

- {{QW_1 — ex. rotation de la clé service_role exposée}}
- {{QW_2 — ex. suppression d'un secret du bundle public}}
- {{QW_3 — ex. policy RLS sur une table critique}}

### 6.2 Corrections structurelles

- {{STRUCT_1 — ex. revue de toutes les policies via pg_policies}}
- {{STRUCT_2 — ex. tests de non-régression RLS en CI}}
- {{STRUCT_3 — ex. rotation des secrets et coffre-fort}}

### 6.3 Critères de clôture / Closure criteria

- [ ] Chaque finding P0/P1 a un test de vérification rejoué avec succès.
- [ ] Aucun secret n'apparaît dans le bundle public ni dans l'historique git.
- [ ] `scope.txt` et le rapport final sont archivés.
- [ ] Le client signe la recette / The client signs off.

---

## 7. Limites et honnêteté / Limitations and honesty

| Limite | Conséquence | Comment la lire |
|---|---|---|
| Analyse JWT locale | un `alg=none` détecté ne prouve pas l'acceptation serveur | confirmer par une requête lab |
| `200 + []` PostgREST | ne prouve **pas** l'absence de faille | classer `inconclusif` |
| Lecture seule | pas de post-exploitation ni d'élévation | le risque réel peut être sous-estimé |
| Une table par scan | couverture partielle du schéma | lister les tables non testées |
| Échantillon limité | pas de garantie statistique | ne pas extrapoler |
| Synthèse LLM | peut reformuler, jamais inventer | relecture humaine obligatoire |
| Lab ≠ production | les policies du lab diffèrent | rejouer sur staging autorisé |
| Pas de scan de bundle exhaustif | un secret peut rester invisible | compléter par une revue manuelle |

**Ce que ce rapport ne dit pas / What this report does not say :** il ne garantit
pas l'absence de vulnérabilités non testées. Il documente ce qui a été testé,
comment, et avec quelles limites.

---

## 8. Annexes / Appendices

### A. `scope.txt` (extrait / excerpt)

```text
{{COLLER_LE_SCOPE_EXACT}}
```

### B. Matrice de tests / Test matrix

| # | Test | Cible | Résultat | Preuve |
|---|---|---|---|---|
| 1 | `alg:none` | {{HOST}} | {{RESULTAT}} | {{ID}} |
| 2 | Secret HMAC faible | {{HOST}} | {{RESULTAT}} | {{ID}} |
| 3 | `exp` expiré | {{HOST}} | {{RESULTAT}} | {{ID}} |
| 4 | RLS `profiles` | {{HOST}} | {{RESULTAT}} | {{ID}} |
| 5 | RLS `sessions` | {{HOST}} | {{RESULTAT}} | {{ID}} |
| 6 | Écriture anon refusée | {{HOST}} | {{RESULTAT}} | {{ID}} |

### C. Glossaire / Glossary

| Terme | Définition |
|---|---|
| JWT | JSON Web Token — jeton signé, trois segments `header.payload.signature` |
| RLS | Row Level Security — policies PostgreSQL par ligne |
| PostgREST | couche REST automatique au-dessus de PostgreSQL (Supabase) |
| `anon` | clé publique Supabase, sans privilège utilisateur |
| `service_role` | clé serveur Supabase, contourne RLS — ne jamais exposer |
| CVSS | Common Vulnerability Scoring System |
| CWE | Common Weakness Enumeration |
| Canari | écriture réversible minimale pour prouver une faille d'écriture |
| Inconclusif | test qui ne permet ni de confirmer ni d'infirmer |

### D. Références / References

- OWASP JWT Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html
- Supabase RLS — https://supabase.com/docs/guides/database/postgres/row-level-security
- PostgREST — https://postgrest.org/en/stable/
- CVSS v3.1 — https://www.first.org/cvss/v3-1/specification-document
- NIST SP 800-115 — https://csrc.nist.gov/pubs/sp/800/115/final
- OWASP Juice Shop — https://owasp.org/www-project-juice-shop/

### E. Index des preuves / Evidence index

| ID | Fichier / capture | Date | Cible | Hash SHA-256 |
|---|---|---|---|---|
| {{ID}} | `{{FICHIER}}` | {{DATE}} | {{HOST}} | `{{HASH}}` |

---

## 9. Attestation / Sign-off

**Auditeur / Auditor**

Nom : {{AUTEUR}} · Date : {{DATE}} · Signature : ____________________

**Client / Client**

Nom : {{CLIENT_REP}} · Date : {{DATE}} · Signature : ____________________

**Mention / Statement :** les tests ont été réalisés dans le périmètre autorisé
décrit en §2, en lecture seule, sans dissimulation de logs. Les preuves sont
conservées et disponibles sur demande. / Tests were performed within the
authorized scope in §2, read-only, without hiding logs. Evidence is retained
and available on request.

---

## 10. Checklist avant remise / Pre-delivery checklist

- [ ] Toutes les `{{...}}` sont remplacées.
- [ ] Chaque finding confirmé a une preuve HTTP complète.
- [ ] Les observations sont étiquetées comme telles.
- [ ] Les secrets et données personnelles sont caviardés.
- [ ] Le décompte §4 correspond aux findings §5.
- [ ] Le plan §6 a un propriétaire et un délai par action.
- [ ] Les limites §7 sont explicites.
- [ ] `scope.txt` en annexe correspond au périmètre réel.
- [ ] Le rapport est relu par une deuxième personne.
- [ ] Les signatures §9 sont présentes.
