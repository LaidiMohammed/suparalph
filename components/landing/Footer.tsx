import Link from "next/link";
import type { Dictionary, Locale } from "@/lib/i18n/dictionaries";
import Logo from "@/components/ui/Logo";

export default function Footer({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const base = `/${locale}`;
  const anchors = [`${base}#method`, `${base}#detections`, `${base}#faq`];

  return (
    <footer className="bg-ink text-paper">
      <div className="mx-auto max-w-content px-4 py-14 sm:px-6 sm:py-16">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-4">
            <Link href={base} className="flex items-center gap-2.5" aria-label="SupaRalph">
              <Logo size={28} />
              <span className="font-display text-xl font-black tracking-tight text-paper">SupaRalph</span>
            </Link>
            <p className="mt-4 max-w-[26ch] text-sm leading-relaxed text-paper/55">{dict.footer.tagline}</p>
          </div>

          <nav aria-label={dict.footer.colProduct} className="md:col-span-2">
            <p className="font-mono text-[9px] font-bold uppercase tracking-signage text-accent">{dict.footer.colProduct}</p>
            <ul className="mt-3 space-y-2">
              {dict.footer.colProductLinks.map((label, i) => (
                <li key={label}>
                  <a href={anchors[i]} className="text-sm text-paper/65 transition-colors hover:text-paper">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="md:col-span-3">
            <p className="font-mono text-[9px] font-bold uppercase tracking-signage text-accent">{dict.footer.colLegal}</p>
            <ul className="mt-3 space-y-2 text-sm leading-snug text-paper/65">
              <li>{dict.footer.scopeLine}</li>
              <li>{dict.footer.ethicsLine}</li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <p className="font-mono text-[9px] font-bold uppercase tracking-signage text-accent">{dict.footer.colProject}</p>
            <ul className="mt-3 space-y-2 text-sm leading-snug text-paper/65">
              {dict.footer.projectLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-paper/10 pt-6">
          <p className="max-w-3xl font-mono text-[10px] leading-relaxed text-paper/40">{dict.footer.legal}</p>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-[10px] uppercase tracking-signage text-paper/45">
              © 2026 — {dict.footer.rights}
            </p>
            <Link href={`${base}/app`} className="font-mono text-[10px] uppercase tracking-signage text-accent transition-colors hover:text-paper">
              → /app · console
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
