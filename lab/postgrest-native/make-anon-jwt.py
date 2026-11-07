"""Genere un JWT HS256 de lab (role anon/authenticated) pour PostgREST.

Usage :
    python make-anon-jwt.py <secret> [role]

Le secret et le token sont des valeurs de lab jetables : jamais un secret reel.
"""
from __future__ import annotations

import sys
import time

import jwt

if len(sys.argv) < 2:
    raise SystemExit("usage: python make-anon-jwt.py <secret> [role]")

secret = sys.argv[1]
role = sys.argv[2] if len(sys.argv) > 2 else "anon"

token = jwt.encode(
    {
        "role": role,
        "iss": "suparalph-native-lab",
        "aud": "authenticated",
        "exp": int(time.time()) + 86_400,
    },
    secret,
    algorithm="HS256",
)
print(token)
