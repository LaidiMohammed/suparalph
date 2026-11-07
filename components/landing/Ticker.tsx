import type { Dictionary } from "@/lib/i18n/dictionaries";

export default function Ticker({ dict }: { dict: Dictionary }) {
  const items = dict.ticker.items;
  const doubled = [...items, ...items];
  return (
    <div className="flex items-stretch border-b hairline bg-paper-deep/60" aria-hidden="true">
      <div className="flex shrink-0 items-center border-r hairline bg-accent px-3 py-2 sm:px-4">
        <span className="font-mono text-[9px] font-bold uppercase tracking-signage text-onaccent">
          {dict.ticker.label}
        </span>
      </div>
      <div className="ticker-mask relative flex flex-1 items-center overflow-hidden">
        <div className="flex w-max animate-marquee whitespace-nowrap py-2">
          {doubled.map((item, i) => (
            <span key={i} className="mx-6 font-mono text-[10px] font-medium tracking-wide text-ink/70">
              <span className="mr-2 text-accent">◆</span>
              {item}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
