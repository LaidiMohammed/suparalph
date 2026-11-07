"""Application du périmètre légal — scope.txt. Toute cible hors périmètre est refusée.

Format scope.txt :
  - une entrée par ligne : hôte exact (`localhost`), IPv4/CIDR, port optionnel
    (`127.0.0.1:54321`), wildcard (`*.exemple.com`), ou URL complète
    (`https://atelier-demo.supabase.co` — le schéma et le chemin sont ignorés)
  - les lignes vides et celles commençant par `#` sont ignorées

Sémantique de la correspondance :
  - entrée sans port  → hôte exacte (ou wildcard), port quelconque accepté
  - entrée avec port  → hôte ET port doivent correspondre exactement
  - wildcard sans port uniquement (pas de wildcard sur IP)
"""
from __future__ import annotations

import ipaddress
import re
from urllib.parse import urlparse


class ScopeError(ValueError):
    """La cible est hors périmètre autorisé."""


_HOST_RE = re.compile(
    r"[a-z0-9]([a-z0-9\-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9\-]*[a-z0-9])?)*"
)


def load_scope(scope_file) -> list[str]:
    """Lit et normalise les entrées du scope (ignore commentaires et lignes vides)."""
    entries: list[str] = []
    try:
        with open(scope_file, encoding="utf-8") as fh:
            for raw in fh:
                line = raw.split("#", 1)[0].strip().lower()
                if not line:
                    continue
                entries.append(_normalize(line))
    except FileNotFoundError:
        return []
    return entries


_CIDR_RE = re.compile(r"\d{1,3}(\.\d{1,3}){3}/\d{1,2}")


def _safe_port(parsed) -> int | None:
    try:
        return parsed.port
    except ValueError:
        raise ScopeError(f"Port hors plage (1-65535) : {parsed.netloc!r}") from None


def _normalize(line: str) -> str:
    """Normalise une ligne : `https://host:port/path` → `host:port` ; `*.x` et CIDR supportés."""
    raw = line.strip().lower()
    if _CIDR_RE.fullmatch(raw):
        try:
            return str(ipaddress.ip_network(raw, strict=False))
        except ValueError as exc:
            raise ScopeError(f"CIDR invalide : {line!r}") from exc
    parsed = urlparse(raw if "://" in raw else f"//{raw}")
    host = parsed.hostname or ""
    host = host.strip().lower().strip(".")
    port = _safe_port(parsed)
    wildcard = raw_wildcard(raw, host)
    if not host:
        raise ScopeError(f"Entrée de périmètre illisible : {line!r}")
    if wildcard:
        host = host.removeprefix("*.")
        if not _HOST_RE.fullmatch(host):
            raise ScopeError(f"Wildcard invalide : {line!r}")
        if port:
            return f"*.{host}:{port}"
        return f"*.{host}"
    try:
        ip = ipaddress.ip_address(host)
        base = str(ip)
    except ValueError:
        if not _HOST_RE.fullmatch(host):
            raise ScopeError(f"Entrée de périmètre invalide : {line!r}")
        base = host
    if port:
        return f"{base}:{port}"
    return base


def raw_wildcard(line: str, host: str) -> bool:
    """Détecte un wildcard même sans schéma (`*.exemple.com`)."""
    body = line.split("#", 1)[0].strip().lower()
    body = body.removeprefix("http://").removeprefix("https://")
    return body.startswith("*.")


def _entry_matches(host: str, port: int | None, entry: str) -> bool:
    entry_host, _, entry_port = entry.partition(":")
    if entry_host.startswith("*."):
        suffix = entry_host[2:]
        return host == suffix or host.endswith("." + suffix)
    try:
        net = ipaddress.ip_network(entry_host, strict=False)
        host_ip = ipaddress.ip_address(host)
        if host_ip not in net:
            return False
    except ValueError:
        if host != entry_host:
            return False
    if entry_port:
        return port is not None and port == int(entry_port)
    return True


def validate_target(target: str, scope_file) -> str:
    """Normalise la cible et lève ScopeError si hors périmètre."""
    if not target or any(ch in target for ch in " \t\n"):
        raise ScopeError("Cible vide ou contenant des espaces — refus.")

    candidate = target if "://" in target else f"http://{target}"
    parsed = urlparse(candidate)
    if parsed.scheme not in ("http", "https"):
        raise ScopeError(f"Schéma non autorisé : {parsed.scheme!r} (http/https uniquement).")
    host = parsed.hostname
    if not host:
        raise ScopeError(f"Hôte illisible dans la cible : {target!r}.")
    port = _safe_port(parsed)

    entries = load_scope(scope_file)
    if not entries:
        raise ScopeError("scope.txt absent ou vide — aucun périmètre autorisé. Refus.")

    for entry in entries:
        if _entry_matches(host.lower(), port, entry):
            suffix = f":{port}" if port else ""
            return f"{parsed.scheme}://{host}{suffix}"

    raise ScopeError(f"Hors périmètre : {host!r}{f':{port}' if port else ''} n'est pas dans scope.txt. Refus.")
