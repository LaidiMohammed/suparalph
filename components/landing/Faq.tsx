"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export default function Faq({ dict }: { dict: Dictionary }) {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="faq" className="scroll-mt-20 border-b hairline">
      <div className="mx-auto max-w-content px-4 py-16 sm:px-6 sm:py-24">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-signage text-accent-ink">
          {dict.faq.eyebrow}
        </p>
        <h2 className="mt-4 font-display text-[clamp(2.4rem,6vw,4.2rem)] font-black leading-[1.0] tracking-tight">
          {dict.faq.title}
        </h2>

        <div className="mt-12 max-w-4xl border-t border-ink/10">
          {dict.faq.items.map((item, i) => {
            const isOpen = open === i;
            return (
              <div key={i} className="border-b border-ink/10">
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${i}`}
                  className="group flex w-full items-center justify-between gap-6 py-6 text-left"
                >
                  <span className="text-lg font-semibold leading-snug text-ink transition-colors duration-200 group-hover:text-accent-ink sm:text-xl">
                    {item.q}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`shrink-0 rounded-hard border border-ink/15 p-1.5 transition-transform duration-300 ${
                      isOpen ? "rotate-45 border-accent text-accent" : "text-ink/60"
                    }`}
                  >
                    <Plus size={16} strokeWidth={2.2} />
                  </span>
                </button>
                {isOpen && (
                  <div id={`faq-panel-${i}`} className="animate-riseIn pb-6 pr-12">
                    <p className="max-w-2xl leading-relaxed text-ink-soft">{item.a}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
