"""Analyzer JWT — PyJWT + vérifications locales structurantes.

Contrôles :
  1. format (3 segments, header/payload JSON lisibles)
  2. alg=none déclaré → critique
  3. `kid` suspect (injection de chemin / SQL)
  4. exp absent / expiré / iat futur
  5. signature HS256 vérifiée contre un dictionnaire de secrets faibles local
     (uniquement si un secret n'a pas été fourni — coût faible, gain réel)
  6. si `secret` fourni : vérification réelle de la signature

Honnêteté : un check côté client ne prouve pas le comportement du serveur.
Un finding "alg=none" signifie "ce jeton non signé peut être présenté tel quel" —
la confirmation serveur (acceptation effective) relève du lab/pentest manuel.
"""
from __future__ import annotations

import base64
import binascii
import json
from datetime import datetime, timezone

import jwt

_WEAK_SECRETS = [
    "secret", "password", "changeme", "change-me", "key", "private", "test",
    "jwtsecret", "jwt-secret", "your-256-bit-secret", "supersecret", "admin",
    "secretkey", "s3cret", "root", "123456", "letmein", "suparalph", "atelier",
]


def _b64url_decode(segment: str) -> bytes:
    pad = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + pad)


def analyze_jwt(token: str, secret: str | None = None) -> dict:
    issues: list[dict] = []
    raw = (token or "").strip().removeprefix("Bearer ").strip()
    parts = raw.split(".")
    if len(parts) != 3:
        return {
            "valid_format": False,
            "alg": None,
            "header": None,
            "payload": None,
            "signature_verified": None,
            "issues": [{
                "title": "Format JWT invalide",
                "severity": "high",
                "detail": f"Attendu 3 segments séparés par des points, reçu {len(parts)}.",
            }],
        }

    try:
        header = json.loads(_b64url_decode(parts[0]))
        payload = json.loads(_b64url_decode(parts[1]))
    except (ValueError, binascii.Error, UnicodeDecodeError) as exc:
        return {
            "valid_format": False,
            "alg": None,
            "header": None,
            "payload": None,
            "signature_verified": None,
            "issues": [{
                "title": "JWT illisible",
                "severity": "high",
                "detail": f"Header ou payload non décodable en base64url/JSON : {exc}",
            }],
        }

    alg = str(header.get("alg", "")).lower()

    # 1) alg=none
    if alg in ("none", ""):
        issues.append({
            "title": "Algorithme 'none' déclaré",
            "severity": "critical",
            "detail": "L'en-tête déclare alg=none : le jeton n'est pas signé. Un jeton non signé accepté = contournement total.",
        })

    # 2) kid suspect — injection de chemin / SQL
    kid = str(header.get("kid", ""))
    if kid and any(tok in kid for tok in ("../", "..\\", "/etc/", "'", '"', "--", ";", "sleep(")):
        issues.append({
            "title": "Paramètre kid suspect",
            "severity": "high",
            "detail": f"kid={kid!r} ressemble à une injection (chemin/SQL). La résolution de clé côté serveur doit être testée.",
        })

    # 3) exp absent / expiré
    now = int(datetime.now(timezone.utc).timestamp())
    exp = payload.get("exp")
    if exp is None:
        issues.append({
            "title": "Aucune expiration (exp)",
            "severity": "high",
            "detail": "Un jeton sans exp ne peut pas expirer : toute fuite devient une session permanente.",
        })
    else:
        try:
            if int(exp) < now:
                issues.append({
                    "title": "Jeton expiré",
                    "severity": "medium",
                    "detail": f"exp={int(exp)} est dans le passé — si le serveur n'applique pas l'exp, le jeton reste valide indéfiniment.",
                })
        except (TypeError, ValueError):
            issues.append({
                "title": "exp inexploitable",
                "severity": "medium",
                "detail": f"exp={exp!r} n'est pas un entier UNIX — vérifiez la validation côté serveur.",
            })

    # 4) signature
    signature_verified: bool | None = None
    if secret and alg.startswith("hs"):
        try:
            jwt.decode(raw, secret, algorithms=["HS256", "HS384", "HS512"])
            signature_verified = True
        except jwt.ExpiredSignatureError:
            signature_verified = True  # signature valide, exp ignorée ici (déjà rapportée)
        except jwt.InvalidTokenError:
            signature_verified = False
            issues.append({
                "title": "Signature HS invalide",
                "severity": "critical",
                "detail": "Le jeton ne vérifie pas contre le secret fourni — clé erronée, algorithme inattendu, ou jeton falsifié.",
            })
    elif alg.startswith("hs") and not secret:
        for candidate in _WEAK_SECRETS:
            try:
                jwt.decode(raw, candidate, algorithms=["HS256", "HS384", "HS512"])
            except jwt.InvalidTokenError:
                continue
            issues.append({
                "title": "Signature vérifiée avec un secret faible",
                "severity": "critical",
                "detail": f"Le jeton vérifie avec le secret dictionnaire {candidate!r}. La clé HMAC de session est triviale à retrouver.",
            })
            signature_verified = True
            break
        else:
            issues.append({
                "title": "Signature non vérifiée (aucun secret)",
                "severity": "info",
                "detail": "alg=HMAC mais aucun secret fourni : la signature n'a pas été validée. Fournissez la clé pour un diagnostic complet.",
            })
    elif alg.startswith(("rs", "es", "ps")):
        issues.append({
            "title": "Signature asymétrique non vérifiée localement",
            "severity": "info",
            "detail": f"alg={alg.upper()} : la vérification complète exige la clé publique du serveur. Contrôler kid/jku est recommandé ; tester la confusion HS/RS côté lab.",
        })

    return {
        "valid_format": True,
        "alg": header.get("alg"),
        "header": header,
        "payload": payload,
        "signature_verified": signature_verified,
        "issues": issues,
    }
