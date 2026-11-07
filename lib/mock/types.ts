export type Severity = "critical" | "high" | "medium" | "low" | "info" | "pass";
export type ScanType = "full" | "jwt" | "rls";
export type CredType = "jwt" | "anon";
export type ScanPhase = "jwt" | "rls" | "report";
export type PhaseState = "pending" | "running" | "done";

export interface BilingualText {
  fr: string;
  en: string;
}

export interface Finding {
  id: string;
  phase: Exclude<ScanPhase, "report">;
  severity: Severity;
  cvss: number | null;
  title: BilingualText;
  description: BilingualText;
  evidence: { request: string; response: string };
  extracted: string | null;
  recommendation: BilingualText;
  validated: boolean;
  cwe: string | null;
}

export interface ScanConfig {
  target: string;
  type: ScanType;
  credType: CredType;
  /** JWT ou clé anon — JAMAIS persisté localement ; transmis uniquement en session au backend (Milestone 4). */
  credential?: string;
}

export interface ScanResult {
  id: string;
  targetHost: string;
  type: ScanType;
  credType: CredType;
  locale: string;
  startedAt: number;
  finishedAt: number;
  findings: Finding[];
  summary: Record<Severity, number>;
}

export const SEVERITY_ORDER: Severity[] = ["critical", "high", "medium", "low", "info", "pass"];
