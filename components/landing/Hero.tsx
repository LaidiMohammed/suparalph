import Link from "next/link";
import { ArrowRight, ArrowDown, FileSearch } from "lucide-react";
import type { Dictionary, Locale } from "@/lib/i18n/dictionaries";
import Stamp from "@/components/ui/Stamp";
import SeverityBadge from "@/components/ui/SeverityBadge";
import dossierBg from "@/assets/bg-dossier.svg";

export default function Hero({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const base = `/${locale}`;
  return (
    <section className="relative overflow-hidden border-b hairline">
      {/* Fond dossier (SVG importé) — quadrillage bleu-print, lignes de niveau, caviardages fantômes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${dossierBg.src})` }}
      />
      {/* Voile navy pour le contraste texte ≥ 4.5:1 */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-paper/40" />
      {/* Colonne d'échelle — cassure verticale volontaire */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 top-0 hidden w-12 select-none border-r hairline xl:block"
      >
        <div className="flex h-full flex-col items-center justify-between py-8">
          <span className="font-mono text-[9px] uppercase tracking-signage text-ink/55 [writing-mode:vertical-rl]">
            SupaRalph — Inspection 2026 — Papier n°001
          </span>
          <div className="flex flex-col gap-[13px]">
            {Array.from({ length: 22 }).map((_, i) => (
              <span key={i} className={`block h-px bg-ink/30 ${i % 5 === 0 ? "w-6" : "w-3"}`} />
            ))}
          </div>
          <span className="font-mono text-[9px] uppercase tracking-signage text-ink/55 [writing-mode:vertical-rl]">
            0 ————— 120 mm
          </span>
        </div>
      </div>

      <div className="relative mx-auto grid max-w-content grid-cols-1 items-center gap-10 px-4 pb-16 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-12 lg:gap-6 lg:pb-24 xl:pl-20">
        {/* Colonne texte */}
        <div className="lg:col-span-7">
          <p className="mb-6 flex items-center gap-3 font-mono text-[10px] font-semibold uppercase tracking-signage text-ink/60">
            <span aria-hidden="true" className="inline-block h-2 w-2 bg-accent" />
            {dict.hero.eyebrow}
          </p>

          <h1 className="font-display font-black leading-[0.95] tracking-tight text-ink">
            <span className="block text-[clamp(3.1rem,10vw,5.6rem)]">{dict.hero.line1}</span>
            <span className="block text-[clamp(3.1rem,10vw,5.6rem)]">{dict.hero.line2}</span>
            <span className="block text-[clamp(3.1rem,10vw,5.6rem)] italic text-accent">{dict.hero.line3}</span>
          </h1>

          <p className="mt-7 max-w-[34rem] text-[1.05rem] leading-relaxed text-ink-soft sm:text-lg">
            {dict.hero.sub}
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link
              href={`${base}/app`}
              className="group inline-flex items-center gap-3 rounded-hard bg-accent px-6 py-4 font-mono text-[11px] font-bold uppercase tracking-signage text-onaccent transition-colors duration-200 hover:bg-accent-hover"
            >
              {dict.hero.ctaPrimary}
              <ArrowRight size={16} strokeWidth={2.4} aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
            <a
              href="#method"
              className="group inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-signage text-ink underline decoration-accent decoration-2 underline-offset-8 transition-colors hover:text-accent-ink"
            >
              {dict.hero.ctaSecondary}
              <ArrowDown size={14} aria-hidden="true" className="transition-transform duration-200 group-hover:translate-y-0.5" />
            </a>
          </div>

          <p className="mt-8 font-mono text-[9px] uppercase leading-relaxed tracking-signage text-ink/60">
            Lecture d’abord · Aucune attaque destructive · scope.txt
          </p>
        </div>

        {/* Dossier d'audit — échantillon */}
        <div className="relative mx-auto w-full max-w-md lg:col-span-5">
          <div
            aria-hidden="true"
            className="absolute -left-6 top-8 hidden rotate-[-4deg] select-none font-display text-[7rem] font-black leading-none text-ink/[0.05] md:block"
          >
            §7
          </div>

          <figure className="relative rotate-[-1.5deg] rounded-hard border hairline bg-surface p-5 shadow-dossier transition-transform duration-500 hover:rotate-0 sm:p-6">
            <div className="flex items-center justify-between border-b hairline pb-3">
              <figcaption className="flex items-center gap-2 font-mono text-[9px] font-semibold uppercase tracking-signage text-ink/60">
                <FileSearch size={12} aria-hidden="true" />
                {dict.hero.dossierLabel}
              </figcaption>
              <span aria-hidden="true" className="h-2 w-2 animate-blink bg-accent" />
            </div>

            <p className="mt-4 truncate font-mono text-[10px] text-ink/55">{dict.hero.dossierTarget}</p>

            <div className="mt-3 rounded-hard border border-critical/30 bg-critical/[0.04] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SeverityBadge label={dict.hero.dossierBadge} severity="critical" />
                <span className="font-mono text-[9px] text-ink/60">RLS-001</span>
              </div>
              <p className="mt-3 font-mono text-[11px] font-semibold leading-snug text-ink">
                {dict.hero.dossierFinding}
              </p>
              <pre className="codeblock mt-3 overflow-x-auto rounded-hard bg-deep p-3 text-ink/85">
                {dict.hero.dossierHttp}
              </pre>
              <p className="mt-3 font-mono text-[10px] text-ink/60">{dict.hero.dossierRows}</p>
            </div>

            <div className="mt-4 flex items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-signage text-ink/60">{dict.hero.dossierVerdict}</p>
                <p className="mt-1 font-mono text-[10px] text-ink/55">atelier-demo · 12 findings</p>
              </div>
              <Stamp text={dict.hero.dossierStamp} tone="critical" className="text-xs" />
            </div>
          </figure>
        </div>
      </div>
    </section>
  );
}
