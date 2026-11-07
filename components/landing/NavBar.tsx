"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X, ArrowRight } from "lucide-react";
import type { Dictionary, Locale } from "@/lib/i18n/dictionaries";
import Logo from "@/components/ui/Logo";
import LangToggle from "@/components/ui/LangToggle";

export default function NavBar({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const [open, setOpen] = useState(false);
  const base = `/${locale}`;
  const links = [
    { href: `${base}#method`, label: dict.nav.method },
    { href: `${base}#evidence`, label: dict.nav.evidence },
    { href: `${base}#detections`, label: dict.nav.detections },
    { href: `${base}#scope`, label: dict.nav.scope },
    { href: `${base}#faq`, label: dict.nav.faq },
  ];

  return (
    <header className="sticky top-0 z-40 border-b hairline bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-content items-center justify-between gap-4 px-4 sm:px-6">
        <Link href={base} className="group flex items-center gap-2.5" aria-label="SupaRalph">
          <Logo size={30} />
          <span className="font-display text-[1.35rem] font-black leading-none tracking-tight">
            SupaRalph
          </span>
          <span className="mt-[3px] hidden font-mono text-[9px] font-medium uppercase tracking-signage text-ink/50 sm:inline">
            Audit
          </span>
        </Link>

        <nav aria-label="Sections" className="hidden items-center gap-6 lg:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="font-mono text-[10px] font-semibold uppercase tracking-signage text-ink/70 transition-colors duration-200 hover:text-accent"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <LangToggle current={locale} />
          <Link
            href={`${base}/app`}
            className="hidden items-center gap-2 rounded-hard bg-accent px-3.5 py-2 font-mono text-[10px] font-semibold uppercase tracking-signage text-onaccent transition-colors duration-200 hover:bg-accent-hover hover:text-onaccent sm:inline-flex"
          >
            {dict.nav.cta}
            <ArrowRight size={13} strokeWidth={2.2} aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? "Fermer / Close" : "Menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-hard border border-ink/15 text-ink transition-colors hover:border-ink/40 lg:hidden"
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t hairline bg-paper lg:hidden">
          <nav aria-label="Sections (mobile)" className="mx-auto max-w-content space-y-1 px-4 py-4 sm:px-6">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="block rounded-hard border border-transparent px-3 py-3 font-mono text-xs font-semibold uppercase tracking-signage text-ink/80 transition-colors hover:border-ink/15 hover:text-accent"
              >
                {l.label}
              </a>
            ))}
            <Link
              href={`${base}/app`}
              onClick={() => setOpen(false)}
              className="mt-2 flex items-center justify-center gap-2 rounded-hard bg-accent px-3 py-3 font-mono text-xs font-semibold uppercase tracking-signage text-onaccent"
            >
              {dict.nav.cta}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
