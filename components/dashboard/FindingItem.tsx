import { ChevronDown, BadgeCheck, Eye, Network, FileWarning, Lightbulb } from "lucide-react";
import type { Finding } from "@/lib/mock/types";
import type { Dictionary, Locale } from "@/lib/i18n/dictionaries";
import SeverityBadge from "@/components/ui/SeverityBadge";

function ResponseBlock({ raw }: { raw: string }) {
  const lines = raw.split("\n");
  return (
    <pre className="codeblock overflow-x-auto rounded-hard bg-ink p-4 leading-relaxed">
      {lines.map((line, i) => {
        let cls = "text-paper/80";
        if (/^HTTP\/1\.1 [23]/.test(line)) cls = "text-emerald-400 font-semibold";
        else if (/^HTTP\/1\.1 [45]/.test(line)) cls = "text-red-400 font-semibold";
        else if (/^(GET|POST|PUT|DELETE|PATCH) /.test(line)) cls = "text-accent";
        else if (/^(Host|apikey|Authorization|Content-Type|Accept|Prefer):/.test(line)) cls = "text-sky-300/80";
        return (
          <span key={i} className={`block ${cls}`}>
            {line || " "}
          </span>
        );
      })}
    </pre>
  );
}

interface FindingItemProps {
  finding: Finding;
  locale: Locale;
  dict: Dictionary;
  expanded: boolean;
  onToggle: () => void;
}

export default function FindingItem({ finding, locale, dict, expanded, onToggle }: FindingItemProps) {
  const loc = locale === "en" ? "en" : "fr";
  return (
    <article className="overflow-hidden rounded-hard border hairline bg-surface transition-shadow duration-200">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex w-full items-center gap-3 px-3 py-3 text-left transition-colors duration-150 hover:bg-paper sm:gap-4 sm:px-4"
      >
        <SeverityBadge label={dict.app.sev[finding.severity]} severity={finding.severity} />
        <span className="hidden w-14 shrink-0 font-mono text-[10px] font-bold text-ink/50 sm:inline">
          {finding.id}
        </span>
        <span className="min-w-0 flex-1 text-[13px] font-semibold leading-snug text-ink sm:text-sm">
          {finding.title[loc]}
        </span>
        {finding.validated ? (
          <BadgeCheck size={17} aria-label={dict.app.finding.validated} className="shrink-0 text-pass" />
        ) : (
          <Eye size={16} aria-label={dict.app.finding.notValidated} className="shrink-0 text-medium" />
        )}
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`shrink-0 text-ink/40 transition-transform duration-300 ${expanded ? "rotate-180" : ""}`}
        />
      </button>

      {expanded && (
        <div className="animate-riseIn border-t hairline px-4 py-4">
          <p className="text-sm leading-relaxed text-ink-soft">{finding.description[loc]}</p>

          <div className="mt-4">
            <p className="mb-1.5 flex items-center gap-2 font-mono text-[9px] font-bold uppercase tracking-signage text-ink/50">
              <Network size={11} aria-hidden="true" />
              {dict.app.finding.evidence}
            </p>
            <ResponseBlock raw={`${finding.evidence.request}\n${finding.evidence.response}`} />
          </div>

          {finding.extracted && (
            <div className="mt-4">
              <p className="mb-1.5 flex items-center gap-2 font-mono text-[9px] font-bold uppercase tracking-signage text-ink/50">
                <FileWarning size={11} aria-hidden="true" />
                {dict.app.finding.extracted}
              </p>
              <p className="overflow-x-auto rounded-hard border border-accent/40 bg-accent/5 px-3 py-2 font-mono text-[10px] leading-relaxed text-accent-ink">
                {finding.extracted}
              </p>
            </div>
          )}

          <div className="mt-4 flex items-start gap-2 rounded-hard border border-pass/30 bg-pass/5 px-3 py-2.5">
            <Lightbulb size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-pass" />
            <p className="text-[13px] leading-relaxed text-ink-soft">
              <span className="mr-1.5 font-mono text-[9px] font-bold uppercase tracking-signage text-pass">
                {dict.app.finding.recommendation}
              </span>
              {finding.recommendation[loc]}
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[9px] uppercase tracking-signage text-ink/45">
            {finding.cvss !== null && (
              <span>
                {dict.app.finding.cvss} — <b className="text-ink">{finding.cvss.toFixed(1)}</b>
              </span>
            )}
            {finding.cwe && <span>{finding.cwe}</span>}
            <span>{finding.phase}</span>
            <span className={finding.validated ? "text-pass" : "text-medium"}>
              {finding.validated ? dict.app.finding.validated : dict.app.finding.notValidated}
            </span>
          </div>
        </div>
      )}
    </article>
  );
}
