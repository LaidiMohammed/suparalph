"""Configuration via variables d'environnement.

SCOPE_FILE       — chemin du scope.txt (défaut : scope.txt à la racine du repo)
SUPARALPH_DB     — chemin de la base SQLite (défaut : suparalph.db dans backend/)
"""
from __future__ import annotations

import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = BACKEND_DIR.parent

SCOPE_FILE = Path(os.environ.get("SCOPE_FILE", REPO_ROOT / "scope.txt"))
DB_FILE = Path(os.environ.get("SUPARALPH_DB", BACKEND_DIR / "suparalph.db"))

CORS_ORIGINS = [
    "http://localhost:3000",
    "https://suparalph.vercel.app",
]
