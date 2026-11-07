/**
 * Client backend réel (Milestone 4) — branchement via NEXT_PUBLIC_API_URL.
 *
 * Sémantique : si NEXT_PUBLIC_API_URL est absente, MOCK_MODE est true et le
 * moteur mock (lib/mock/engine) est utilisé — la démo Vercel reste intacte.
 * Une réponse du backend est mappée vers le même ScanResult que le mock.
 *
 * Note de périmètre (M4) : une session audite UN credential. credType=jwt ⇒ audit
 * JWT via /scan/jwt ; credType=anon ⇒ sonde RLS/PostgREST sur NEXT_PUBLIC_RLS_TABLE
 * (défaut « secrets », la table critique du lab) via /scan/rls. La phase non
 * auditée passe à done sans finding.
 */
import type {
  Finding,
  ScanConfig,
  ScanPhase,
  ScanResult,
  Severity,
} from "@/lib/mock/types";
import type { ScanHandlers, ScanHandle } from "@/lib/mock/engine";
import { SEVERITY_ORDER } from "@/lib/mock/types";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
export const MOCK_MODE = API_BASE.length === 0;
export const RLS_TABLE = process.env.NEXT_PUBLIC_RLS_TABLE ?? "secrets";

const TIMEOUT_MS = 30_000;

/** @typedef {{ onPhase(phase: ScanPhase, state: PhaseState): void; onFinding(f: Finding): void; onDone(r: ScanResult): void; onCancel?(): void }} ApiHandlers */

const SEV_ALIAS: Record<string, Severity> = {
  critical: "critical",
  high: "high",
  medium: "medium",
  low: "low",
  info: "info",
};

const JWT_CWE: Record<string, string> = {
  "Algorithme 'none' déclaré": "CWE-347",
  "Paramètre kid suspect": "CWE-89",
  "Aucune expiration (exp)": "CWE-613",
  "Jeton expiré": "CWE-613",
  "Signature vérifiée avec un secret faible": "CWE-347",
  "Signature HS invalide": "CWE-347",
  "Format JWT invalide": "CWE-20",
  "JWT illisible": "CWE-20",
};

const JWT_SEVERITY_FALLBACK: Severity = "info";

function normalizeSeverity(raw: unknown): Severity {
  const s = String(raw ?? "info").toLowerCase();
  return SEV_ALIAS[s] ?? JWT_SEVERITY_FALLBACK;
}

function hostOf(target: string): string {
  try {
    return new URL(target).hostname;
  } catch {
    return target.replace(/^https?:\/\//, "").split("/")[0] || target;
  }
}

async function postJson(path: string, body: unknown, signal?: AbortSignal): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const resp = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: signal ?? controller.signal,
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const detail = typeof data?.detail === "string" ? data.detail : `HTTP ${resp.status}`;
      throw new Error(detail);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

let counter = 0;
function nextId(prefix: string): string {
  counter += 1;
  return `${prefix}-${String(counter).padStart(3, "0")}`;
}

function mapJwtFinding(issue: { severity?: string; title?: string; detail?: string }): Finding {
  const title = String(issue.title ?? "Finding");
  return {
    id: nextId("jwt"),
    phase: "jwt",
    severity: normalizeSeverity(issue.severity),
    cvss: null,
    title: { fr: title, en: title },
    description: {
      fr: String(issue.detail ?? ""),
      en: String(issue.detail ?? ""),
    },
    evidence: {
      request: "Analyse locale du token (aucun paquet n'a été émis sur le réseau pour ce contrôle)",
      response: String(issue.detail ?? ""),
    },
    extracted: null,
    recommendation: {
      fr: "Corrigez côté serveur : whitelist d'algorithmes (RS256/ES256), exp obligatoire, secret ≥ 32 octets, kid résolu côté serveur.",
      en: "Fix server-side: algorithm whitelist (RS256/ES256), mandatory exp, 32-byte+ secret, server-side kid resolution.",
    },
    validated: false,
    cwe: JWT_CWE[title] ?? null,
  };
}

function mapRlsFinding(finding: any, proof: any): Finding {
  const title = String(finding?.title ?? "Table lisible par la clé anon");
  return {
    id: nextId("rls"),
    phase: "rls",
    severity: normalizeSeverity(finding?.severity),
    cvss: null,
    title: { fr: title, en: title },
    description: {
      fr: String(finding?.detail ?? ""),
      en: String(finding?.detail ?? ""),
    },
    evidence: {
      request: String(proof?.request ?? ""),
      response: String(proof?.response ?? ""),
    },
    extracted: null,
    recommendation: {
      fr: "Activez la RLS sur la table et ajoutez des policies explicites (pas de policy « using (true) »). Rejouez ensuite la sonde.",
      en: "Enable RLS with explicit policies (never « using (true) »). Re-run the probe afterwards.",
    },
    validated: true,
    cwe: "CWE-862",
  };
}

export function startApiScan(config: ScanConfig, locale: string, handlers: ScanHandlers): ScanHandle {
  let cancelled = false;
  // Un token JWT part en /scan/jwt, une clé anon en /scan/rls — jamais mélangés.
  const run = async () => {
    const startedAt = Date.now();
    const isJwt = config.credType === "jwt";

    handlers.onPhase(isJwt ? "jwt" : "rls", "running");
    const collected: Finding[] = [];

    try {
      if (isJwt) {
        const data = await postJson("/scan/jwt", { token: config.credential ?? "", secret: undefined });
        for (const issue of data?.findings ?? []) {
          if (cancelled) return;
          const f = mapJwtFinding(issue);
          handlers.onFinding(f);
          collected.push(f);
        }
        handlers.onPhase("jwt", "done");
        handlers.onPhase("rls", "done");
      } else {
        const target = config.target.trim();
        const authorizationRef = process.env.NEXT_PUBLIC_AUTHORIZATION_REF ?? "";
        if (authorizationRef.trim().length < 8) {
          throw new Error(
            "NEXT_PUBLIC_AUTHORIZATION_REF requis (≥ 8 caractères, référence de l'autorisation écrite) pour un scan RLS réel.",
          );
        }
        const data = await postJson("/scan/rls", {
          supabase_url: target,
          anon_key: config.credential ?? "",
          table: RLS_TABLE,
          authorization_ref: authorizationRef,
        });
        for (const raw of data?.findings ?? []) {
          if (cancelled) return;
          const f = mapRlsFinding(raw, raw?.proof);
          handlers.onFinding(f);
          collected.push(f);
        }
        handlers.onPhase("rls", "done");
        handlers.onPhase("jwt", "done");
      }
    } catch (err) {
      if (cancelled) return;
      const message = err instanceof Error ? err.message : "Erreur backend inconnue";
      handlers.onFinding({
        id: nextId("sys"),
        phase: isJwt ? "jwt" : "rls",
        severity: "info",
        cvss: null,
        title: { fr: "Backend injoignable", en: "Backend unreachable" },
        description: { fr: message, en: message },
        evidence: {
          request: `${isJwt ? "POST /scan/jwt" : "POST /scan/rls"} @ ${API_BASE}`,
          response: message,
        },
        extracted: null,
        recommendation: {
          fr: "Vérifiez que le backend (uvicorn :8000) est démarré et que NEXT_PUBLIC_API_URL pointe dessus.",
          en: "Check the backend (uvicorn :8000) is running and NEXT_PUBLIC_API_URL points to it.",
        },
        validated: false,
        cwe: null,
      });
      handlers.onPhase(isJwt ? "jwt" : "rls", "done");
      handlers.onPhase(isJwt ? "rls" : "jwt", "done");
    }

    if (cancelled) return;
    handlers.onPhase("report", "running");

    const finishedAt = Date.now();
    const summary = Object.fromEntries(
      SEVERITY_ORDER.map((s) => [s, collected.filter((f) => f.severity === s).length]),
    ) as Record<Severity, number>;

    const result: ScanResult = {
      id: `scan-${startedAt.toString(36)}`,
      targetHost: hostOf(config.target),
      type: config.type,
      credType: config.credType,
      locale,
      startedAt,
      finishedAt,
      findings: collected,
      summary,
    };
    handlers.onPhase("report", "done");
    handlers.onDone(result);
  };

  void run();

  return {
    cancel() {
      if (cancelled) return;
      cancelled = true;
      handlers.onCancel?.();
    },
  };
}
