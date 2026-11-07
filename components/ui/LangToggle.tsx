"use client";

import { usePathname, useRouter } from "next/navigation";
import { locales, type Locale } from "@/lib/i18n/dictionaries";

export default function LangToggle({ current, variant = "dark-on-paper" }: { current: Locale; variant?: "dark-on-paper" | "paper-on-ink" }) {
  const pathname = usePathname() ?? "/fr";
  const router = useRouter();

  const switchTo = (lang: Locale) => {
    if (lang === current) return;
    document.cookie = `suparalph_lang=${lang};path=/;max-age=31536000;samesite=lax`;
    const segments = pathname.split("/");
    segments[1] = lang;
    router.replace(segments.join("/") || `/${lang}`);
  };

  const base =
    variant === "paper-on-ink"
      ? "border-paper/25 text-paper/70"
      : "border-ink/20 text-ink/60";
  const active =
    variant === "paper-on-ink" ? "text-paper border-paper/60" : "text-ink border-ink";

  return (
    <div
      role="group"
      aria-label="Langue / Language"
      className={`inline-flex items-center overflow-hidden rounded-hard border font-mono text-[11px] font-semibold tracking-signage ${base}`}
    >
      {locales.map((lang, i) => (
        <button
          key={lang}
          type="button"
          onClick={() => switchTo(lang)}
          aria-pressed={lang === current}
          className={`px-2.5 py-1.5 uppercase transition-colors duration-200 hover:text-accent ${
            lang === current ? active : ""
          } ${i > 0 ? "border-l border-inherit" : ""}`}
        >
          {lang}
        </button>
      ))}
    </div>
  );
}
