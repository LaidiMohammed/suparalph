import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Dictionary, Locale } from "@/lib/i18n/dictionaries";

export default function FinalCta({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-6 bottom-0 hidden select-none font-display text-[11rem] font-black leading-none text-ink/[0.04] lg:block"
      >
        SR
      </div>
      <div className="mx-auto flex max-w-content flex-col gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="font-display text-[clamp(2.6rem,7.5vw,5rem)] font-black leading-[0.97] tracking-tight text-ink">
            {dict.finalCta.title}
            <br />
            <span className="italic text-accent">{dict.finalCta.titleAccent}</span>
          </h2>
          <p className="mt-6 font-mono text-[11px] font-semibold uppercase tracking-signage text-ink/50">
            {dict.finalCta.sub}
          </p>
        </div>
        <Link
          href={`/${locale}/app`}
          className="group inline-flex shrink-0 items-center gap-3 rounded-hard border-2 border-ink bg-transparent px-7 py-4 font-mono text-[11px] font-bold uppercase tracking-signage text-ink transition-all duration-200 hover:border-accent hover:bg-accent hover:text-onaccent"
        >
          {dict.finalCta.cta}
          <ArrowRight size={16} strokeWidth={2.4} aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-1" />
        </Link>
      </div>
    </section>
  );
}
