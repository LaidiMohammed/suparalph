"use client";

import { History, Trash2, ChevronRight } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { ScanResult } from "@/lib/mock/types";

interface HistoryPanelProps {
  dict: Dictionary;
  history: ScanResult[];
  onSelect: (result: ScanResult) => void;
  onClear: () => void;
}

export default function HistoryPanel({ dict, history, onSelect, onClear }: HistoryPanelProps) {
  return (
    <section aria-labelledby="history-heading" className="rounded-hard border hairline bg-surface p-5">
      <div className="flex items-center justify-between border-b hairline pb-3">
        <h2
          id="history-heading"
          className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-signage text-ink"
        >
          <History size={12} aria-hidden="true" />
          {dict.app.history.title}
        </h2>
        {history.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-signage text-ink/45 transition-colors hover:text-critical"
          >
            <Trash2 size={11} aria-hidden="true" />
            {dict.app.history.clear}
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <p className="py-4 text-[12px] leading-relaxed text-ink/45">{dict.app.history.empty}</p>
      ) : (
        <ul className="mt-2 divide-y divide-ink/10">
          {history.map((scan) => {
            const critHigh = scan.summary.critical + scan.summary.high;
            return (
              <li key={scan.id}>
                <button
                  type="button"
                  onClick={() => onSelect(scan)}
                  className="group flex w-full items-center gap-3 py-3 text-left transition-colors hover:bg-paper"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-[11px] font-semibold text-ink">{scan.targetHost}</p>
                    <p className="mt-0.5 font-mono text-[9px] uppercase tracking-signage text-ink/45">
                      {new Date(scan.finishedAt).toLocaleDateString(scan.locale === "en" ? "en-GB" : "fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                      {" · "}
                      {scan.type}
                      {" · "}
                      {scan.findings.length} {dict.app.history.findings}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-[10px] font-bold ${
                      critHigh > 0 ? "text-critical" : "text-pass"
                    }`}
                  >
                    {critHigh > 0 ? `${critHigh}C/H` : "OK"}
                  </span>
                  <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-ink/30 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
