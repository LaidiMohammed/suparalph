"""Modèles Pydantic d'entrée/sortie de l'API."""
from __future__ import annotations

from pydantic import BaseModel, Field


class JwtScanRequest(BaseModel):
    token: str = Field(min_length=10, description="JWT à analyser (avec ou sans préfixe 'Bearer ')")
    secret: str | None = Field(default=None, description="Secret HMAC optionnel pour vérification réelle")


class RlsScanRequest(BaseModel):
    supabase_url: str = Field(min_length=8, description="URL du projet, ex. https://atelier-demo.supabase.co")
    anon_key: str = Field(min_length=20, description="Clé anon (jamais persistée, jamais loggée)")
    table: str = Field(min_length=1, max_length=128, pattern=r"^[A-Za-z_][A-Za-z0-9_]*$")
    authorization_ref: str = Field(min_length=8, description="Référence de l'autorisation écrite (obligatoire)")


class ScanSummary(BaseModel):
    id: int
    kind: str
    target: str
    status: str


class Finding(BaseModel):
    severity: str
    title: str
    detail: str
    proof: dict | None = None


class ScanResult(BaseModel):
    id: int
    kind: str
    target: str
    status: str
    created_at: int
    findings: list[Finding]
