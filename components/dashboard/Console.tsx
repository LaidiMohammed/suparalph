"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Lock,
  Timer,
  Check,
  CircleDashed,
  Loader2,
  FileJson2,
  FileText,
  RotateCcw,
  ShieldAlert,
  ListFilter,
  TriangleAlert,
} from "lucide-react";
import type { Dictionary, Locale } from "@/lib/i18n/dictionaries";
import type {
  Finding,
  PhaseState,
  ScanConfig,
  ScanPhase,
  ScanResult,
  ScanType,
  Severity,
} from "@/lib/mock/types";
import { SEVERITY_ORDER } from "@/lib/mock/types";
import { startMockScan, type ScanHandle } from "@/lib/mock/engine";
import { MOCK_MODE, startApiScan } from "@/lib/api";
import { buildJson, buildMarkdown, downloadFile, sevLabel } from "@/lib/report";
import Logo from "@/components/ui/Logo";
import LangToggle from "@/components/ui/LangToggle";
import Stamp from "@/components/ui/Stamp";
import ScanForm from "@/components/dashboard/ScanForm";
import FindingItem from "@/components/dashboard/FindingItem";
import HistoryPanel from "@/components/dashboard/HistoryPanel";

type Status = "idle" | "running" | "done" | "cancelled";

const HISTORY_KEY = "suparalph_history";
const SEV_TEXT: Record<Severity, string> = {
  critical: "text-critical",
  high: "text-high",
  medium: "text-medium",
  low: "text-info",
  info: "text-info",
  pass: "text-pass",
};

const VISIBLE_PHASES: Record<ScanType, ScanPhase[]> = {
  full: ["jwt", "rls", "report"],
  jwt: ["jwt", "report"],
  rls: ["rls", "report"],
};

function PhaseStep({
  index,
  label,
  state,
  labels,
}: {
  index: string;
  label: string;
  state: PhaseState;
  labels: { pending: string; running: string; done: string };
}) {
  const styles =
    state === "done"
      ? "border-pass text-pass"
      : state === "running"
        ? "border-accent text-accent-ink"
        : "border-ink/20 text-ink/35";
  return (
    <li className="flex flex-1 items-center gap-3 rounded-hard border hairline bg-paper px-3 py-2.5">
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 font-mono text-[10px] font-bold ${styles}`}
        aria-hidden="true"
      >
        {state === "done" ? (
          <Check size={13} strokeWidth={3} />
        ) : state === "running" ? (
          <Loader2 size={13} className="animate-spin" />
        ) : (
          index
        )}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-mono text-[9px] font-bold uppercase tracking-signage text-ink/70">
          {label}
        </span>
        <span
          className={`mt-0.5 block font-mono text-[8px] uppercase tracking-signage ${
            state === "done" ? "text-pass" : state === "running" ? "text-accent-ink" : "text-ink/35"
          }`}
        >
          {state === "done" ? labels.done : state === "running" ? labels.running : labels.pending}
        </span>
      </span>
    </li>
  );
}

export default function Console({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const [status, setStatus] = useState<Status>("idle");
  const [config, setConfig] = useState<ScanConfig | null>(null);
  const [phases, setPhases] = useState<Record<ScanPhase, PhaseState>>({ jwt: "pending", rls: "pending", report: "pending" });
  const [findings, setFindings] = useState<Finding[]>([]);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | Severity>("all");
  const [history, setHistory] = useState<ScanResult[]>([]);

  const handleRef = useRef<ScanHandle | null>(null);
  const startedRef = useRef(0);

  // Restaurer l'historique local (navigateur uniquement)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ScanResult[];
        if (Array.isArray(parsed)) setHistory(parsed.slice(0, 10));
      }
    } catch {
      window.localStorage.removeItem(HISTORY_KEY);
    }
  }, []);

  // Chronomètre pendant le scan
  useEffect(() => {
    if (status !== "running") return;
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startedRef.current) / 1000)), 250);
    return () => clearInterval(t);
  }, [status]);

  // Annuler proprement si l'utilisateur quitte la page
  useEffect(() => () => handleRef.current?.cancel(), []);

  const visiblePhases = config ? VISIBLE_PHASES[config.type] : VISIBLE_PHASES.full;

  const counts = useMemo(() => {
    const c: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0, info: 0, pass: 0 };
    for (const f of findings) c[f.severity] += 1;
    return c;
  }, [findings]);

  const filtered = useMemo(
    () => (filter === "all" ? findings : findings.filter((f) => f.severity === filter)),
    [findings, filter],
  );

  const persist = (scan: ScanResult) => {
    setHistory((prev) => {
      const next = [scan, ...prev.filter((s) => s.id !== scan.id)].slice(0, 10);
      try {
        window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        /* quota plein — l'historique est un confort, pas une donnée critique */
      }
      return next;
    });
  };

  const start = (cfg: ScanConfig) => {
    handleRef.current?.cancel();
    startedRef.current = Date.now();
    setConfig(cfg);
    setStatus("running");
    setFindings([]);
    setResult(null);
    setExpanded(null);
    setFilter("all");
    setElapsed(0);
    setPhases({ jwt: "pending", rls: "pending", report: "pending" });
    const callbacks = {
      onPhase: (phase: ScanPhase, state: PhaseState) => setPhases((prev) => ({ ...prev, [phase]: state })),
      onFinding: (finding: Finding) => setFindings((prev) => [...prev, finding]),
      onDone: (scan: ScanResult) => {
        setResult(scan);
        setStatus("done");
        setElapsed(Math.floor((scan.finishedAt - scan.startedAt) / 1000));
        persist(scan);
      },
      onCancel: () => setStatus("cancelled"),
    };
    handleRef.current = MOCK_MODE
      ? startMockScan(cfg, locale, callbacks)
      : startApiScan(cfg, locale, callbacks);
  };

  const cancel = () => handleRef.current?.cancel();

  const reset = () => {
    handleRef.current?.cancel();
    setStatus("idle");
    setConfig(null);
    setFindings([]);
    setResult(null);
    setExpanded(null);
    setFilter("all");
    setPhases({ jwt: "pending", rls: "pending", report: "pending" });
  };

  const selectFromHistory = (scan: ScanResult) => {
    handleRef.current?.cancel();
    setConfig({ target: `https://${scan.targetHost}`, type: scan.type, credType: scan.credType });
    setStatus("done");
    setResult(scan);
    setFindings(scan.findings);
    setExpanded(null);
    setFilter("all");
    setElapsed(Math.floor((scan.finishedAt - scan.startedAt) / 1000));
    setPhases({ jwt: "done", rls: "done", report: "done" });
  };

  const clearHistory = () => {
    window.localStorage.removeItem(HISTORY_KEY);
    setHistory([]);
  };

  const dateStamp = (scan: ScanResult) => new Date(scan.finishedAt).toISOString().slice(0, 10);
  const exportJson = () =>
    result && downloadFile(`suparalph-${result.targetHost}-${dateStamp(result)}.json`, buildJson(result), "application/json");
  const exportMd = () =>
    result && downloadFile(`suparalph-${result.targetHost}-${dateStamp(result)}.md`, buildMarkdown(result), "text/markdown;charset=utf-8");

  const mmss = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;
  const criticalHigh = counts.critical + counts.high;
  const phaseLabels = { pending: dict.app.phasePending, running: dict.app.phaseRunning, done: dict.app.phaseDone };

  return (
    <div className="min-h-screen bg-paper">
      {/* Barre supérieure */}
      <header className="sticky top-0 z-30 border-b hairline bg-paper/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-content items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href={`/${locale}`}
              aria-label={dict.app.back}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-hard border border-ink/15 text-ink/70 transition-colors hover:border-ink/40 hover:text-ink"
            >
              <ArrowLeft size={16} strokeWidth={2} />
            </Link>
            <Logo size={26} />
            <div className="min-w-0">
              <h1 className="font-display text-base font-black leading-tight tracking-tight sm:text-lg">
                {dict.app.title}
              </h1>
              <p className="hidden items-center gap-1.5 font-mono text-[8px] uppercase tracking-signage text-ink/60 sm:flex">
                <Lock size={9} aria-hidden="true" className="text-pass" />
                {dict.app.subtitle}
              </p>
            </div>
          </div>
          <LangToggle current={locale} />
        </div>
      </header>

      <main className="mx-auto max-w-content px-4 py-5 sm:px-6 sm:py-7">
        <div className="grid items-start gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
          {/* Colonne gauche : formulaire + historique */}
          <div className="space-y-5">
            <ScanForm dict={dict} running={status === "running"} onStart={start} onCancel={cancel} />
            <HistoryPanel dict={dict} history={history} onSelect={selectFromHistory} onClear={clearHistory} />
          </div>

          {/* Colonne droite : état du scan + findings */}
          <div aria-live="polite">
            {status === "idle" && (
              <div className="flex min-h-[28rem] flex-col items-center justify-center rounded-hard border-2 border-dashed border-ink/15 bg-paper-deep/30 px-6 py-12 text-center">
                <span aria-hidden="true" className="select-none font-display text-[7rem] font-black leading-none text-ink/[0.07]">
                  SR
                </span>
                <h2 className="-mt-10 font-display text-2xl font-bold tracking-tight">{dict.app.idle.title}</h2>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-soft">{dict.app.idle.sub}</p>
                <p className="mt-8 max-w-xs font-mono text-[8px] uppercase leading-relaxed tracking-signage text-ink/55">
                  {dict.app.idle.hint}
                </p>
              </div>
            )}

            {status === "cancelled" && (
              <div className="rounded-hard border border-critical/40 bg-critical/5 p-8 text-center">
                <TriangleAlert size={28} aria-hidden="true" className="mx-auto text-critical" />
                <p className="mt-4 font-mono text-[11px] uppercase leading-relaxed tracking-signage text-critical">
                  {dict.app.scanError}
                </p>
                <button
                  type="button"
                  onClick={reset}
                  className="mt-6 inline-flex items-center gap-2 rounded-hard border border-ink px-5 py-3 font-mono text-[10px] font-bold uppercase tracking-signage text-ink transition-colors hover:bg-accent hover:text-onaccent"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  {dict.app.summary.newScan}
                </button>
              </div>
            )}

            {(status === "running" || status === "done") && (
              <>
                {/* Bandeau de phases */}
                <div className="rounded-hard border hairline bg-surface p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="min-w-0 font-mono text-[10px] font-bold uppercase tracking-signage text-ink/70">
                      <span className="text-accent-ink">●</span>{" "}
                      <span className="break-all">{config?.target}</span>
                    </p>
                    <p className="flex shrink-0 items-center gap-2 font-mono text-[11px] font-semibold tabular-nums text-ink/70">
                      <Timer size={13} aria-hidden="true" />
                      {dict.app.elapsed} {mmss}
                    </p>
                  </div>
                  <ol className="mt-3 flex flex-col gap-2 sm:flex-row">
                    {visiblePhases.map((phase) => (
                      <PhaseStep
                        key={phase}
                        index={phase === "jwt" ? "01" : phase === "rls" ? "02" : "03"}
                        label={dict.app.phases[phase]}
                        state={phases[phase]}
                        labels={phaseLabels}
                      />
                    ))}
                  </ol>
                </div>

                {/* Synthèse (scan terminé) */}
                {status === "done" && result && (
                  <div className="mt-4 rounded-hard border hairline bg-surface p-5">
                    <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                      <div>
                        <Stamp text={dict.app.summary.reportStamp} tone="accent" className="text-xs" />
                        <p className="mt-3 font-mono text-[8px] uppercase tracking-signage text-ink/55">
                          {dict.app.summary.model}
                        </p>
                        <div className="mt-4 flex flex-wrap gap-6">
                          {SEVERITY_ORDER.filter((sev) => counts[sev] > 0).map((sev) => (
                            <div key={sev}>
                              <p className={`font-display text-4xl font-black leading-none ${SEV_TEXT[sev]}`}>
                                {counts[sev]}
                              </p>
                              <p className="mt-1.5 font-mono text-[8px] font-bold uppercase tracking-signage text-ink/50">
                                {sevLabel(locale, sev)}
                              </p>
                            </div>
                          ))}
                        </div>
                        {criticalHigh > 0 && (
                          <p className="mt-4 flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-signage text-critical">
                            <ShieldAlert size={12} aria-hidden="true" />
                            {criticalHigh} {dict.app.summary.findings} — {dict.app.summary.critical} + {dict.app.summary.high}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-col gap-2">
                        <button
                          type="button"
                          onClick={exportJson}
                          className="inline-flex items-center justify-center gap-2 rounded-hard border border-ink px-4 py-2.5 font-mono text-[10px] font-bold uppercase tracking-signage text-ink transition-colors hover:bg-accent hover:text-onaccent"
                        >
                          <FileJson2 size={14} aria-hidden="true" />
                          {dict.app.summary.exportJson}
                        </button>
                        <button
                          type="button"
                          onClick={exportMd}
                          className="inline-flex items-center justify-center gap-2 rounded-hard border border-ink px-4 py-2.5 font-mono text-[10px] font-bold uppercase tracking-signage text-ink transition-colors hover:bg-accent hover:text-onaccent"
                        >
                          <FileText size={14} aria-hidden="true" />
                          {dict.app.summary.exportMd}
                        </button>
                        <button
                          type="button"
                          onClick={reset}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-signage text-ink/55 underline decoration-accent decoration-2 underline-offset-4 transition-colors hover:text-accent-ink"
                        >
                          <RotateCcw size={13} aria-hidden="true" />
                          {dict.app.summary.newScan}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Findings */}
                <div className="mt-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-mono text-[10px] font-bold uppercase tracking-signage text-ink">
                      Findings — {findings.length}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrer par sévérité / Filter by severity">
                      <ListFilter size={13} aria-hidden="true" className="text-ink/55" />
                      <button
                        type="button"
                        onClick={() => setFilter("all")}
                        aria-pressed={filter === "all"}
                        className={`rounded-hard border px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-signage transition-colors ${
                          filter === "all" ? "border-accent bg-accent text-onaccent" : "border-ink/20 text-ink/55 hover:border-ink/45 hover:text-ink"
                        }`}
                      >
                        {locale === "en" ? "ALL" : "TOUS"} · {findings.length}
                      </button>
                      {SEVERITY_ORDER.filter((sev) => counts[sev] > 0).map((sev) => (
                        <button
                          key={sev}
                          type="button"
                          onClick={() => setFilter(filter === sev ? "all" : sev)}
                          aria-pressed={filter === sev}
                          className={`rounded-hard border px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-signage transition-colors ${
                            filter === sev ? "border-accent bg-accent text-onaccent" : "border-ink/20 text-ink/55 hover:border-ink/45 hover:text-ink"
                          }`}
                        >
                          {sevLabel(locale, sev)} · {counts[sev]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <ul className="mt-2.5 space-y-2">
                    {filtered.map((finding) => (
                      <li key={finding.id} className="animate-riseIn">
                        <FindingItem
                          finding={finding}
                          locale={locale}
                          dict={dict}
                          expanded={expanded === finding.id}
                          onToggle={() => setExpanded((cur) => (cur === finding.id ? null : finding.id))}
                        />
                      </li>
                    ))}
                    {filtered.length === 0 && (
                      <li className="flex items-center gap-2 rounded-hard border border-dashed border-ink/20 px-4 py-6 font-mono text-[10px] uppercase tracking-signage text-ink/55">
                        <CircleDashed size={14} aria-hidden="true" />
                        {status === "running" ? (locale === "en" ? "Waiting for first proof…" : "En attente de la première preuve…") : "—"}
                      </li>
                    )}
                  </ul>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
