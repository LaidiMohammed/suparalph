import type { Finding } from "./types";

/**
 * Findings réalistes du labo d'entraînement SupaRalph.
 * Chaque preuve est un couple (requête, réponse) HTTP réelle contre le lab.
 * Les données extraites sont caviardées côté affichage — jamais de secret réel ici.
 */
export const MOCK_FINDINGS: Finding[] = [
  {
    id: "JWT-001",
    phase: "jwt",
    severity: "critical",
    cvss: 9.8,
    cwe: "CWE-347",
    validated: true,
    title: {
      fr: "alg:none accepté par l'API",
      en: "alg:none accepted by the API",
    },
    description: {
      fr: "L'API Supabase accepte un JWT dont l'en-tête déclare “alg”:“none” et dont la signature est vide. Un attaquant forge n'importe quel sub et l'API le traite comme authentifié.",
      en: "The Supabase API accepts a JWT whose header declares “alg”:“none” with an empty signature. An attacker forges any sub and the API treats it as authenticated.",
    },
    evidence: {
      request:
        'GET /rest/v1/rpc/get_full_profile HTTP/1.1\nHost: atelier-demo.supabase.co\nAuthorization: Bearer eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJpc3MiOiJzdXBhYmFzZSIsInJvbGUiOiJzZXJ2aWNlX3JvbGUiLCJzdWIiOiJhZG1pbiJ9.',
      response:
        'HTTP/1.1 200 OK\nContent-Type: application/json\n\n[{"sub":"admin","role":"service_role","email":"a*****@atelier.example"}]',
    },
    extracted: '{"sub":"admin","role":"service_role","email":"a*****@atelier.example"}',
    recommendation: {
      fr: "Épinglez l'algorithme attendu côté serveur (algorithms: ['HS256'] ou JWKS strict), rejetez 'none' explicitement et envisagez le rognage de signature côté Edge Functions.",
      en: "Pin the expected algorithm server-side (algorithms: ['HS256'] or strict JWKS), reject 'none' explicitly and consider signature pruning in Edge Functions.",
    },
  },
  {
    id: "JWT-002",
    phase: "jwt",
    severity: "high",
    cvss: 8.1,
    cwe: "CWE-347",
    validated: true,
    title: {
      fr: "Confusion HS256 ↔ RS256",
      en: "HS256 ↔ RS256 confusion",
    },
    description: {
      fr: "Le serveur valide un token signé HMAC-SHA256 avec la clé PUBLIQUE RSA comme secret. Quiconque possède la clé publique (récupérable via le JWKS ou vos docs) forge des tokens arbitraires.",
      en: "The server validates an HMAC-SHA256-signed token using the RSA PUBLIC key as the secret. Anyone holding the public key (recoverable via JWKS or your docs) can forge arbitrary tokens.",
    },
    evidence: {
      request:
        "GET /rest/v1/profiles?select=id HTTP/1.1\nHost: atelier-demo.supabase.co\nAuthorization: Bearer <HS256 signé avec la clé publique RSA, kid récupéré via /auth/v1/.well-known/jwks.json>",
      response: 'HTTP/1.1 200 OK\nContent-Type: application/json\n\n[{"id":"u_0001"},{"id":"u_0002"}]',
    },
    extracted: '[{"id":"u_0001"},{"id":"u_0002"}]',
    recommendation: {
      fr: "Associez chaque kid à un algorithme unique et refusez tout token dont l'alg ne correspond pas au type de clé du JWKS. Ne réutilisez jamais une clé RSA publique comme secret HMAC.",
      en: "Bind each kid to a single algorithm and reject any token whose alg does not match the JWKS key type. Never reuse an RSA public key as an HMAC secret.",
    },
  },
  {
    id: "JWT-003",
    phase: "jwt",
    severity: "high",
    cvss: 8.8,
    cwe: "CWE-345",
    validated: true,
    title: {
      fr: "sub falsifiable sans détection",
      en: "sub forgeable without detection",
    },
    description: {
      fr: "Un token forgé avec sub=user_0002 (signature valide pour un autre compte, payload altéré côté client seulement) est accepté tel quel : l'API ne corrèle pas sub à l'identité signée pour cette route.",
      en: "A token forged with sub=user_0002 (signature valid for another account, client-side modified payload) is accepted as-is: the API does not bind sub to the signed identity on this route.",
    },
    evidence: {
      request:
        "GET /rest/v1/rpc/get_me HTTP/1.1\nHost: atelier-demo.supabase.co\nAuthorization: Bearer <sub réécrit en user_0002, signature originale conservée>",
      response:
        'HTTP/1.1 200 OK\nContent-Type: application/json\n\n{"sub":"user_0002","role":"authenticated","email":"m*****@atelier.example"}',
    },
    extracted: '{"sub":"user_0002","role":"authenticated"}',
    recommendation: {
      fr: "Vérifiez toujours la signature AVANT de lire les claims ; si vous utilisez user_metadata côté client, reflétez-les depuis le JWT signé uniquement, jamais depuis une entrée utilisateur non vérifiée.",
      en: "Always verify the signature BEFORE reading claims; if you use user_metadata client-side, derive it from the signed JWT only, never from unverified user input.",
    },
  },
  {
    id: "JWT-004",
    phase: "jwt",
    severity: "medium",
    cvss: 5.4,
    cwe: "CWE-613",
    validated: true,
    title: {
      fr: "exp / nbf ignorés — token expiré accepté",
      en: "exp / nbf ignored — expired token accepted",
    },
    description: {
      fr: "Un token expiré depuis le 2024-06-01 est accepté sans erreur. L'API ne contrôle pas la fenêtre de validité temporelle des tokens d'accès.",
      en: "A token expired since 2024-06-01 is accepted without error. The API does not enforce the temporal validity window of access tokens.",
    },
    evidence: {
      request:
        "GET /rest/v1/profiles?select=count HTTP/1.1\nHost: atelier-demo.supabase.co\nAuthorization: Bearer <JWT valide jusqu'au 2024-06-01T00:00:00Z>",
      response: 'HTTP/1.1 200 OK\nContent-Type: application/json\n\n[{"count": 1284}]',
    },
    extracted: '{"count": 1284}',
    recommendation: {
      fr: "Activez la validation exp/nbf/iat dans la configuration GoTrue (JWT expiry ≤ 1 h pour les tokens d'accès) et rejetez les horloges décalées de plus de 60 s.",
      en: "Enable exp/nbf/iat validation in the GoTrue configuration (access token TTL ≤ 1h) and reject clocks skewed by more than 60s.",
    },
  },
  {
    id: "JWT-005",
    phase: "jwt",
    severity: "medium",
    cvss: 4.8,
    cwe: "CWE-326",
    validated: false,
    title: {
      fr: "secret HMAC de faible entropie (soupçonné)",
      en: "Low-entropy HMAC secret (suspected)",
    },
    description: {
      fr: "Le kid du token HS256 et la charge utile laissent penser à un secret partagé court (< 32 octets) ou dérivé d'une chaîne prévisible. Non cassé à distance pendant ce scan — observation, pas exploitation.",
      en: "The HS256 kid and payload suggest a short shared secret (< 32 bytes) or one derived from a predictable string. Not cracked remotely during this scan — observation, not exploitation.",
    },
    evidence: {
      request:
        "Décodage local du header/payload (aucune requête réseau)\nkid: supabase-demo-key · alg: HS256 · typ: JWT",
      response:
        "Analyse locale : entropie du secret non vérifiable à distance.\nRecommandation : rotation du secret + passage à 256 bits aléatoires.",
    },
    extracted: null,
    recommendation: {
      fr: "Générez JWT_SECRET via `openssl rand -base64 48`, stockez-le dans le vault Supabase, puis rotez-le. Ne committez jamais le secret dans le repo.",
      en: "Generate JWT_SECRET with `openssl rand -base64 48`, store it in the Supabase vault, then rotate it. Never commit the secret to the repo.",
    },
  },
  {
    id: "RLS-001",
    phase: "rls",
    severity: "critical",
    cvss: 9.1,
    cwe: "CWE-284",
    validated: true,
    title: {
      fr: "profiles lisible avec la clé anon",
      en: "profiles readable with the anon key",
    },
    description: {
      fr: "La table public.profiles n'a aucune policy SELECT restrictive : la clé anon (publique par définition) lit les emails, rôles et métadonnées de tous les utilisateurs.",
      en: "public.profiles has no restrictive SELECT policy: the anon key (public by definition) reads emails, roles and metadata of every user.",
    },
    evidence: {
      request:
        "GET /rest/v1/profiles?select=id,email,role&limit=3 HTTP/1.1\nHost: atelier-demo.supabase.co\napikey: <anon key>\nAuthorization: Bearer <anon key>",
      response:
        'HTTP/1.1 200 OK\nContent-Type: application/json\n\n[{"id":"u_0001","email":"m*****@atelier.example","role":"customer"},{"id":"u_0002","email":"j*****@atelier.example","role":"admin"},{"id":"u_0003","email":"s*****@atelier.example","role":"customer"}]',
    },
    extracted:
      '[{"id":"u_0001","email":"m*****@atelier.example","role":"customer"}, … +2 lignes (total exposées : 1284)]',
    recommendation: {
      fr: "Activer RLS sur profiles et créer une policy `auth.uid() = id` pour SELECT/UPDATE. Retirer la permission anon sur la table, garder uniquement authenticated.",
      en: "Enable RLS on profiles and create an `auth.uid() = id` policy for SELECT/UPDATE. Revoke anon permission on the table; keep authenticated only.",
    },
  },
  {
    id: "RLS-002",
    phase: "rls",
    severity: "critical",
    cvss: 9.6,
    cwe: "CWE-284",
    validated: true,
    title: {
      fr: "sessions lisible avec la clé anon",
      en: "sessions readable with the anon key",
    },
    description: {
      fr: "La table public.sessions expose (user_id, created_at, adresse IP) sans policy. Combinée à RLS-001, elle permet le profilage complet des utilisateurs et la corrélation de sessions.",
      en: "public.sessions exposes (user_id, created_at, IP address) with no policy. Combined with RLS-001, it enables full user profiling and session correlation.",
    },
    evidence: {
      request:
        "GET /rest/v1/sessions?select=user_id,created_at,ip&limit=3 HTTP/1.1\nHost: atelier-demo.supabase.co\napikey: <anon key>\nAuthorization: Bearer <anon key>",
      response:
        'HTTP/1.1 200 OK\nContent-Type: application/json\n\n[{"user_id":"u_0001","created_at":"2026-11-02T09:14:00Z","ip":"196.xx.xx.14"},{"user_id":"u_0002","created_at":"2026-11-02T10:02:00Z","ip":"105.xx.xx.98"}]',
    },
    extracted:
      '[{"user_id":"u_0001","created_at":"2026-11-02T09:14:00Z","ip":"196.xx.xx.14"}, … +1 ligne]',
    recommendation: {
      fr: "RLS immédiat sur sessions : aucune policy anon. Les sessions doivent être accessibles uniquement via service_role (Edge Functions) ou l'utilisateur concerné (auth.uid() = user_id).",
      en: "Immediate RLS on sessions: no anon policy. Sessions must be reachable only via service_role (Edge Functions) or the concerned user (auth.uid() = user_id).",
    },
  },
  {
    id: "RLS-003",
    phase: "rls",
    severity: "medium",
    cvss: 6.5,
    cwe: "CWE-862",
    validated: true,
    title: {
      fr: "INSERT anon possible sur public.feedback",
      en: "anon INSERT possible on public.feedback",
    },
    description: {
      fr: "Canari autorisé par l'opérateur : une insertion anon a réussi sur feedback (ligne canari marquée, supprimée après test). La table n'exige ni authentification ni WITH CHECK sur le contenu.",
      en: "Canary authorized by the operator: an anon insert succeeded on feedback (canary row tagged, removed afterwards). The table requires neither authentication nor a WITH CHECK on content.",
    },
    evidence: {
      request:
        'POST /rest/v1/feedback HTTP/1.1\nHost: atelier-demo.supabase.co\napikey: <anon key>\nContent-Type: application/json\nPrefer: return=representation\n\n{"message":"__suparalph_canary__","author":"anon"}',
      response:
        'HTTP/1.1 201 Created\nContent-Type: application/json\n\n[{"id":9917,"message":"__suparalph_canary__","author":"anon","created_at":"2026-11-07T10:12:30Z"}]',
    },
    extracted: '{"id":9917,"message":"__suparalph_canary__"} — ligne canari, supprimée après test',
    recommendation: {
      fr: "Ajouter une policy INSERT `with check (auth.role() = 'authenticated')` ou un rate-limit par IP, et un champ honeypot pour noyer le spam.",
      en: "Add an INSERT policy `with check (auth.role() = 'authenticated')` or per-IP rate limiting, plus a honeypot field to drown spam.",
    },
  },
  {
    id: "RLS-004",
    phase: "rls",
    severity: "high",
    cvss: 7.5,
    cwe: "CWE-284",
    validated: true,
    title: {
      fr: "Policy « using (true) » sur orders — lecture totale",
      en: "“using (true)” policy on orders — full read",
    },
    description: {
      fr: "La policy SELECT orders autorise using (true) : tout utilisateur authentifié lit TOUTES les commandes, pas seulement les siennes. IDOR structurel, invisible sans test en conditions réelles.",
      en: "The orders SELECT policy allows using (true): any authenticated user reads ALL orders, not just their own. Structural IDOR, invisible without live testing.",
    },
    evidence: {
      request:
        "GET /rest/v1/orders?select=id,total,user_id&limit=5 HTTP/1.1\nHost: atelier-demo.supabase.co\nAuthorization: Bearer <JWT compte client B>",
      response:
        'HTTP/1.1 200 OK\nContent-Type: application/json\n\n[{"id":"ord_1001","total":24900,"user_id":"u_0001"},{"id":"ord_1002","total":8150,"user_id":"u_0007"},{"id":"ord_1003","total":153000,"user_id":"u_0002"}]',
    },
    extracted:
      '[{"id":"ord_1001","total":24900,"user_id":"u_0001"}, … +2 lignes appartenant à d\'autres comptes]',
    recommendation: {
      fr: "Remplacer la policy par `using (auth.uid() = user_id)`. Auditer toutes les tables via pg_policies : `select tablename, policyname, qual from pg_policies`.",
      en: "Replace the policy with `using (auth.uid() = user_id)`. Audit every table via pg_policies: `select tablename, policyname, qual from pg_policies`.",
    },
  },
  {
    id: "RLS-005",
    phase: "rls",
    severity: "critical",
    cvss: 9.9,
    cwe: "CWE-798",
    validated: true,
    title: {
      fr: "service_role détectée dans le bundle JS public",
      en: "service_role detected in the public JS bundle",
    },
    description: {
      fr: "Le bundle front public contient un JWT littéral dont le claim role vaut service_role, tronqué mais reconnaissable. Quiconque le reconstruit contourne TOUTES les policies RLS — accès total à la base.",
      en: "The public front bundle contains a literal JWT whose role claim is service_role — truncated but recognizable. Anyone who recovers it bypasses ALL RLS policies — full database access.",
    },
    evidence: {
      request:
        "GET /assets/app.9f3a1c.js HTTP/1.1\nHost: atelier-demo.supabase.co\nAccept: application/javascript",
      response:
        "HTTP/1.1 200 OK\nContent-Type: application/javascript\nContent-Length: 151884\n\n… motif « role\":\"service_role » détecté à l'offset 0x3F2A — préfixe eyJhbGciOi… (tronqué pour le rapport)…",
    },
    extracted:
      "eyJhbGciOi…role\":\"service_role — extrait JS @0x3F2A (caviardé ; 40 caractères exposés)",
    recommendation: {
      fr: "ROTATION IMMÉDIATE du service_role key dans les settings Supabase, puis suppression du secret du repo et de l'historique git (git filter-repo). Le bundle public ne doit contenir que la clé anon.",
      en: "IMMEDIATE rotation of the service_role key in Supabase settings, then purge the secret from the repo and git history (git filter-repo). The public bundle must only ship the anon key.",
    },
  },
  {
    id: "RLS-006",
    phase: "rls",
    severity: "low",
    cvss: 3.7,
    cwe: "CWE-200",
    validated: true,
    title: {
      fr: "27 tables exposées dans le schéma public (/rest/v1/)",
      en: "27 tables exposed in the public schema (/rest/v1/)",
    },
    description: {
      fr: "Le document OpenAPI auto-généré par PostgREST liste 27 tables du schéma public. L'exposition de métadonnées réduit le coût de reconnaissance — sans données elles-mêmes lisibles, sauf pour les tables sans RLS ci-dessus.",
      en: "The OpenAPI document auto-generated by PostgREST lists 27 public-schema tables. Exposing metadata lowers the cost of reconnaissance — no data itself is readable without the RLS gaps above.",
    },
    evidence: {
      request:
        "GET /rest/v1/ HTTP/1.1\nHost: atelier-demo.supabase.co\nAccept: application/openapi+json",
      response:
        'HTTP/1.1 200 OK\nContent-Type: application/openapi+json\n\n{"openapi":"3.0.0","paths":{ "/profiles": {…}, "/sessions": {…}, "/orders": {…}, … 27 chemins },"components":{"schemas":{"profiles":{…}}}}',
    },
    extracted: "27 chemins : profiles, sessions, orders, feedback, products, categories, …",
    recommendation: {
      fr: "Déplacer les tables internes vers un schéma non exposé (ex. private) ou les retirer des grants API. Garder uniquement les tables destinées à PostgREST dans public.",
      en: "Move internal tables to a non-exposed schema (e.g. private) or revoke their API grants. Keep only tables intended for PostgREST in public.",
    },
  },
  {
    id: "RLS-007",
    phase: "rls",
    severity: "pass",
    cvss: null,
    cwe: null,
    validated: true,
    title: {
      fr: "Écriture anon correctement refusée sur profiles",
      en: "anon write correctly refused on profiles",
    },
    description: {
      fr: "POST anon sur profiles renvoie 42501 (RLS violation) : l'écriture non authentifiée est bien bloquée. Bonne pratique à maintenir.",
      en: "anon POST on profiles returns 42501 (RLS violation): unauthenticated writes are properly blocked. Good practice to maintain.",
    },
    evidence: {
      request:
        'POST /rest/v1/profiles HTTP/1.1\nHost: atelier-demo.supabase.co\napikey: <anon key>\nContent-Type: application/json\n\n{"id":"u_evil","email":"evil@example.net"}',
      response:
        'HTTP/1.1 401 Unauthorized\nContent-Type: application/json\n\n{"code":"42501","message":"new row violates row-level security policy for table \\"profiles\\""}',
    },
    extracted: null,
    recommendation: {
      fr: "Rien à corriger — surveiller la dérive : une policy « using (true) » ajoutée pour un feature oublié réouvrirait la faille silencieusement. Rejouer ce test à chaque release.",
      en: "Nothing to fix — watch for drift: a “using (true)” policy added for a forgotten feature would silently reopen the hole. Re-run this test every release.",
    },
  },
];

export const FINDINGS_BY_PHASE = {
  jwt: MOCK_FINDINGS.filter((f) => f.phase === "jwt"),
  rls: MOCK_FINDINGS.filter((f) => f.phase === "rls"),
};
