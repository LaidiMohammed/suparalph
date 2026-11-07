import { FINDINGS_BY_PHASE } from "./findings";
import type {
  Finding,
  PhaseState,
  ScanConfig,
  ScanPhase,
  ScanResult,
  ScanType,
  Severity,
} from "./types";

type AttackPhase = Exclude<ScanPhase, "report">;

export interface ScanHandlers {
  onPhase: (phase: ScanPhase, state: PhaseState) => void;
  onFinding: (finding: Finding) => void;
  onDone: (result: ScanResult) => void;
  onCancel?: () => void;
}

export interface ScanHandle {
  cancel: () => void;
}

const jitter = (base: number) => base + Math.round((Math.random() - 0.5) * 600);

function hostOf(target: string): string {
  try {
    return new URL(target).host;
  } catch {
    return target;
  }
}

function summarize(findings: Finding[]): Record<Severity, number> {
  const summary: Record<Severity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
    pass: 0,
  };
  for (const f of findings) summary[f.severity] += 1;
  return summary;
}

interface Step {
  phase: AttackPhase;
  finding: Finding;
  delay: number;
}

/** Séquence de découverte des findings : étalée, avec jitter, jamais d'un coup. */
function buildTimeline(type: ScanType): { steps: Step[]; jwtDone: number; rlsDone: number; reportDone: number } {
  const steps: Step[] = [];
  const t = (ms: number) => jitter(ms);

  if (type === "full" || type === "jwt") {
    FINDINGS_BY_PHASE.jwt.forEach((f, i) => {
      steps.push({ phase: "jwt", finding: f, delay: t(900 + i * 1500) });
    });
  }
  const rlsOffset = type === "full" ? 8400 : 400;
  if (type === "full" || type === "rls") {
    FINDINGS_BY_PHASE.rls.forEach((f, i) => {
      steps.push({ phase: "rls", finding: f, delay: t(rlsOffset + 500 + i * 1150) });
    });
  }
  const jwtDone = type === "rls" ? 0 : t(8300);
  const rlsDone = type === "jwt" ? 0 : t(rlsOffset + 500 + FINDINGS_BY_PHASE.rls.length * 1150 + 400);
  const lastEvent = Math.max(...steps.map((s) => s.delay), jwtDone, rlsDone, 1000);
  const reportDone = lastEvent + 1600;
  return { steps, jwtDone, rlsDone, reportDone };
}

export function startMockScan(config: ScanConfig, locale: string, handlers: ScanHandlers): ScanHandle {
  const timers: ReturnType<typeof setTimeout>[] = [];
  const startedAt = Date.now();
  const findings: Finding[] = [];
  const { steps, jwtDone, rlsDone, reportDone } = buildTimeline(config.type);

  const schedule = (delay: number, fn: () => void) => {
    timers.push(setTimeout(fn, Math.max(0, delay)));
  };

  // Phase JWT
  if (config.type !== "rls") {
    schedule(120, () => handlers.onPhase("jwt", "running"));
    schedule(jwtDone, () => handlers.onPhase("jwt", "done"));
  }
  // Phase RLS
  if (config.type !== "jwt") {
    schedule(config.type === "full" ? 8200 : 120, () => handlers.onPhase("rls", "running"));
    schedule(rlsDone, () => handlers.onPhase("rls", "done"));
  }

  for (const step of steps) {
    schedule(step.delay, () => {
      findings.push(step.finding);
      handlers.onFinding(step.finding);
    });
  }

  // Synthèse du rapport puis résultat final
  const reportStart = Math.min(
    ...[
      config.type !== "jwt" ? rlsDone : Infinity,
      config.type !== "rls" ? jwtDone : Infinity,
    ].filter((v) => v !== Infinity),
    reportDone - 1500,
  );
  schedule(reportStart, () => handlers.onPhase("report", "running"));
  schedule(reportDone, () => {
    handlers.onPhase("report", "done");
    const finishedAt = Date.now();
    const result: ScanResult = {
      id: `sr_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36)}`,
      targetHost: hostOf(config.target),
      type: config.type,
      credType: config.credType,
      locale,
      startedAt,
      finishedAt,
      findings: [...findings],
      summary: summarize(findings),
    };
    handlers.onDone(result);
  });

  return {
    cancel: () => {
      for (const t of timers) clearTimeout(t);
      handlers.onCancel?.();
    },
  };
}
