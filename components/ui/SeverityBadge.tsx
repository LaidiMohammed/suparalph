import type { Severity } from "@/lib/mock/types";

const STYLES: Record<Severity, string> = {
  critical: "border-critical text-critical",
  high: "border-high text-high",
  medium: "border-medium text-medium",
  low: "border-info text-info",
  info: "border-info text-info",
  pass: "border-pass text-pass",
};

export default function SeverityBadge({ label, severity }: { label: string; severity: Severity }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-hard border px-2 py-[3px] font-mono text-[10px] font-semibold uppercase tracking-signage ${STYLES[severity]}`}
    >
      <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}
