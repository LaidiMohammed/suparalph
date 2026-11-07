# Lab OWASP Juice Shop — démo reproductible SupaRalph

**But :** disposer d'une cible web vulnérable, locale et légale, pour démontrer
la démarche d'audit de SupaRalph (constat, preuve HTTP, sévérité, remédiation)
sans jamais toucher à un système tiers.

> **Honnêteté :** Juice Shop est une application Node.js, **pas** un projet
> Supabase. Il ne prouve donc ni les findings JWT Supabase ni les findings RLS.
> Il sert de lab générique pour la méthodologie HTTP (version exposée, en-têtes,
> injection SQL en lecture seule) et pour le format de preuve du rapport.
> Les preuves JWT/RLS Supabase se font dans le lab Supabase (voir
> `docs/CYBERSECURITY-ROADMAP.md`, S2–S3).

---

## 1. Prérequis

- Docker Desktop démarré (Windows/macOS/Linux), avec Docker Compose v2.
- Port **3000** libre.
- ~1 Go d'espace disque pour l'image.
- PowerShell 5.1+ pour `demo.ps1` (Windows).

Vérifier Docker :

```powershell
docker --version
docker compose version
```

---

## 2. Démarrage

Depuis ce dossier :

```powershell
docker compose up -d
docker compose ps
```

Attendre que le conteneur soit `healthy` (40–60 s au premier lancement), puis
ouvrir **http://127.0.0.1:3000**.

Le port est publié sur `127.0.0.1` uniquement : le lab n'est pas accessible
depuis le réseau local ni depuis Internet.

### Vérification rapide

```powershell
curl.exe -s -o NUL -w "%{http_code}`n" http://127.0.0.1:3000/
curl.exe -s http://127.0.0.1:3000/rest/admin/application-version
docker compose ps
```

Attendu : `200`, un JSON de version, et un conteneur `healthy`.

---

## 3. Script de preuve

```powershell
.\demo.ps1
```

Le script :

1. vérifie que le conteneur est `healthy` ;
2. vérifie que `/` répond 200 ;
3. capture la version applicative (`/rest/admin/application-version`) ;
4. capture les en-têtes HTTP et liste les en-têtes de sécurité absents ;
5. capture une recherche produit normale.

Chaque exécution crée `evidence/<horodatage>/` avec les fichiers bruts. Ces
fichiers sont **gitignorés** : ils peuvent contenir des données de lab, pas
question de les publier.

### Preuve d'exploitation en lecture seule (optionnelle)

```powershell
.\demo.ps1 -IncludeSqlInjection
```

Le script envoie une charge SQLi classique sur la recherche produit :

```
GET /rest/products/search?q=')) OR 1=1--
```

C'est un **SELECT** en lecture seule : aucun `INSERT`, `UPDATE`, `DELETE`,
`DROP`, aucun déni de service. La réponse contient tous les produits au lieu
du sous-ensemble attendu — c'est la preuve. Le lab est jetable : `docker compose
down` puis `up -d` remet l'état initial.

**Ne jamais utiliser cette charge hors du lab.** C'est précisément le genre de
test qui exige une autorisation écrite et un périmètre explicite.

---

## 4. Ce que le lab démontre (et ne démontre pas)

| Constat | Démontré par | Portée |
|---|---|---|
| Version applicative exposée | `GET /rest/admin/application-version` | information disclosure |
| En-têtes de sécurité absents | `demo.ps1` → `missing-headers.txt` | durcissement |
| Recherche produit injectable (SELECT) | `-IncludeSqlInjection` | preuve d'exploitation lecture seule |
| JWT Supabase | **non** — Juice Shop n'est pas Supabase | lab Supabase requis |
| RLS / PostgREST | **non** — pas de PostgREST ici | lab Supabase requis |
| `service_role` dans un bundle | **non** — dépend de l'app auditée | futur scan de bundle |

Utiliser Juice Shop pour prouver la **méthode**, pas pour prouver Supabase.
Le rapport doit distinguer clairement les deux.

---

## 5. Intégration avec SupaRalph

### Mode générique (headers, version, recherche)

Le backend applique `scope.txt` avant tout appel réseau. Pour utiliser le scope
du lab :

```powershell
$env:SCOPE_FILE = "lab/juice-shop/scope.txt"
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Puis, depuis un autre terminal :

```powershell
curl.exe -s -X POST http://localhost:8000/scan/rls `
  -H "Content-Type: application/json" `
  -d '{"supabase_url":"http://127.0.0.1:3000","anon_key":"lab-only-not-a-supabase-key","table":"products","authorization_ref":"LAB-JUICE-SHOP-2026"}'
```

**Attention :** `/scan/rls` est codé pour PostgREST (`/rest/v1/{table}`).
Juice Shop expose `/api/Products`, pas `/rest/v1/products`. Cette requête
renverra donc `404` ou `unexpected` — c'est normal et ne constitue **pas** une
preuve RLS. Pour Juice Shop, utiliser les commandes `curl` du script, pas
`/scan/rls`.

### Mode démo front

Le front peut rester en mode mock (`x-suparalph-mock: true`) pour la soutenance :
aucun backend requis, zéro risque réseau. Le mode réel sera branché en M4 via
`NEXT_PUBLIC_API_URL`.

---

## 6. Benchmark (à remplir pour le rapport)

| # | Test | Commande | Attendu | Observé | Preuve |
|---|---|---|---|---|---|
| 1 | Version exposée | `/rest/admin/application-version` | 200 + version | | `version.json` |
| 2 | CSP absent | `demo.ps1` | `content-security-policy` absent | | `missing-headers.txt` |
| 3 | X-Content-Type-Options | `demo.ps1` | absent ou `nosniff` | | `headers.txt` |
| 4 | Recherche normale | `/rest/products/search?q=apple` | résultats filtrés | | `search-apple.json` |
| 5 | SQLi lecture seule | `-IncludeSqlInjection` | tous les produits | | `search-sqli.json` |
| 6 | Rejouabilité | `down` + `up -d` | état initial | | capture |

Remplir la colonne « Observé » avec la sortie réelle, pas avec une supposition.
Un tableau vide vaut mieux qu'un résultat inventé.

---

## 7. Réinitialisation et arrêt

```powershell
# Arrêt (conserve le conteneur)
docker compose stop

# Suppression du conteneur (l'état Juice Shop est en mémoire : tout est remis à zéro)
docker compose down

# Redémarrage propre
docker compose up -d
```

L'image reste en cache ; le redémarrage est rapide. Aucun volume persistant
n'est déclaré : les utilisateurs/paniers créés pendant la démo disparaissent
au `down`.

Nettoyage complet (image incluse) :

```powershell
docker compose down --rmi local
```

---

## 8. Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| `port is already allocated` | un autre service écoute sur 3000 | `docker ps` puis arrêter le conteneur, ou changer le port publié |
| `unhealthy` après 2 min | image en cours de pull / ressources insuffisantes | `docker logs suparalph-juice-shop`, allouer 4 Go à Docker |
| `curl` renvoie 000 | lab pas encore prêt | attendre `healthy`, relancer |
| `docker` introuvable | Docker Desktop non démarré | lancer Docker Desktop, attendre le moteur |
| `demo.ps1` bloqué par la policy | exécution de scripts désactivée | `powershell -ExecutionPolicy Bypass -File .\demo.ps1` |
| version 404 | endpoint déplacé selon la version | utiliser `/api/Products` ou l'UI ; mettre à jour le script |

---

## 9. Éthique et périmètre

- **Local only.** Le port est lié à `127.0.0.1` ; ne pas le publier sur `0.0.0.0`.
- **Lab jetable.** Aucune donnée réelle, aucun utilisateur réel.
- **Lecture seule.** La seule « attaque » fournie est un SELECT injecté.
- **Pas de déni de service**, pas de destruction, pas d'exfiltration.
- **Scope explicite.** `scope.txt` du lab ne contient que la boucle locale.
- **Réinitialiser** après la démo : `docker compose down`.

Le jour de la soutenance, dire au jury : « ceci est un lab local, jetable,
conçu pour être vulnérable ; aucune cible externe n'est contactée. » C'est la
phrase qui désamorce 90 % des questions juridiques.

---

## 10. Références

- OWASP Juice Shop : https://owasp.org/www-project-juice-shop/
- Documentation : https://pwning.owasp-juice.shop/
- Docker Compose : https://docs.docker.com/compose/
- Image officielle : https://hub.docker.com/r/bkimminich/juice-shop
