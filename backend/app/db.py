"""Persistance SQLite minimale (stdlib uniquement).

Une table `scans` + une table `findings`. Le token/clé anon n'est JAMAIS stocké :
seuls kind/target (hôte), date, statut et résultat (issues sans secrets).
"""
from __future__ import annotations

import json
import sqlite3
import time
from pathlib import Path


def _conn(db_file: Path) -> sqlite3.Connection:
    db_file.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_file))
    conn.row_factory = sqlite3.Row
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS scans (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            kind TEXT NOT NULL,
            target TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            status TEXT NOT NULL,
            result_json TEXT NOT NULL
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS findings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            scan_id INTEGER NOT NULL REFERENCES scans(id),
            severity TEXT NOT NULL,
            title TEXT NOT NULL,
            detail TEXT NOT NULL,
            proof_json TEXT
        )
        """
    )
    return conn


def save_scan(db_file: Path, kind: str, target: str, status: str, result: dict, findings: list[dict]) -> int:
    conn = _conn(db_file)
    try:
        cur = conn.execute(
            "INSERT INTO scans (kind, target, created_at, status, result_json) VALUES (?,?,?,?,?)",
            (kind, target, int(time.time()), status, json.dumps(result, ensure_ascii=False)),
        )
        scan_id = int(cur.lastrowid)
        for f in findings:
            conn.execute(
                "INSERT INTO findings (scan_id, severity, title, detail, proof_json) VALUES (?,?,?,?,?)",
                (
                    scan_id,
                    f.get("severity", "info"),
                    f.get("title", ""),
                    f.get("detail", ""),
                    json.dumps(f.get("proof"), ensure_ascii=False) if f.get("proof") else None,
                ),
            )
        conn.commit()
        return scan_id
    finally:
        conn.close()


def get_scan(db_file: Path, scan_id: int) -> dict | None:
    conn = _conn(db_file)
    try:
        row = conn.execute("SELECT * FROM scans WHERE id = ?", (scan_id,)).fetchone()
        if row is None:
            return None
        findings = conn.execute(
            "SELECT severity, title, detail, proof_json FROM findings WHERE scan_id = ? ORDER BY id", (scan_id,)
        ).fetchall()
        return {
            "id": row["id"],
            "kind": row["kind"],
            "target": row["target"],
            "created_at": row["created_at"],
            "status": row["status"],
            "result": json.loads(row["result_json"]),
            "findings": [
                {
                    "severity": f["severity"],
                    "title": f["title"],
                    "detail": f["detail"],
                    "proof": json.loads(f["proof_json"]) if f["proof_json"] else None,
                }
                for f in findings
            ],
        }
    finally:
        conn.close()


def update_scan_result(db_file: Path, scan_id: int, result: dict) -> bool:
    """Réécrit result_json (utilisé pour attacher la synthèse) — ne touche pas aux findings."""
    conn = _conn(db_file)
    try:
        cur = conn.execute(
            "UPDATE scans SET result_json = ? WHERE id = ?",
            (json.dumps(result, ensure_ascii=False), scan_id),
        )
        conn.commit()
        return cur.rowcount > 0
    finally:
        conn.close()


def list_scans(db_file: Path, limit: int = 50) -> list[dict]:
    conn = _conn(db_file)
    try:
        rows = conn.execute(
            "SELECT id, kind, target, created_at, status FROM scans ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()
