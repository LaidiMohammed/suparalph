import type { Dictionary } from "@/lib/i18n/dictionaries";
import SeverityBadge from "@/components/ui/SeverityBadge";
import type { Severity } from "@/lib/mock/types";

const SEV_MAP: Record<string, Severity> = {
  critique: "critical",
  "elevé": "high",
  moyen: "medium",
  faible: "low",
  pass: "pass",
};

export default function Detections({ dict }: { dict: Dictionary }) {
  const half = Math.ceil(dict.detections.items.length / 2);
  const columns = [dict.detections.items.slice(0, half), dict.detections.items.slice(half)];

  return (
    <section id="detections" className="scroll-mt-20 border-b hairline">
      <div className="mx-auto max-w-content px-4 py-16 sm:px-6 sm:py-24">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-signage text-accent-ink">
          {dict.detections.eyebrow}
        </p>
        <h2 className="mt-4 max-w-4xl font-display text-[clamp(2.4rem,6vw,4.2rem)] font-black leading-[1.0] tracking-tight">
          {dict.detections.title}
        </h2>
        <p className="mt-5 max-w-2xl leading-relaxed text-ink-soft">{dict.detections.sub}</p>

        <div className="mt-12 grid gap-px overflow-hidden rounded-hard border hairline bg-ink/10 md:grid-cols-2">
          {columns.map((col, ci) => (
            <ul key={ci} className="divide-y divide-ink/10 bg-surface">
              {col.map((item) => (
                <li
                  key={item.code}
                  className="flex items-center gap-4 px-4 py-3.5 transition-colors duration-200 hover:bg-paper"
                >
                  <span className="w-16 shrink-0 font-mono text-[10px] font-bold text-ink/50">{item.code}</span>
                  <span className="flex-1 text-sm leading-snug text-ink-soft">{item.label}</span>
                  <SeverityBadge
                    label={dict.detections.sevLabels[item.sev] ?? item.sev}
                    severity={SEV_MAP[item.sev] ?? "info"}
                  />
                </li>
              ))}
            </ul>
          ))}
        </div>

        <p className="mt-6 font-mono text-[9px] uppercase tracking-signage text-ink/40">
          Catalogue complet : 277 vecteurs documentés — 15 implémentés et prouvés dans le MVP
        </p>
      </div>
    </section>
  );
}
