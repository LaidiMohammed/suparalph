import type { Dictionary } from "@/lib/i18n/dictionaries";

export default function Method({ dict }: { dict: Dictionary }) {
  return (
    <section id="method" className="scroll-mt-20 border-b hairline">
      <div className="mx-auto max-w-content px-4 py-16 sm:px-6 sm:py-24">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-signage text-accent-ink">
          {dict.method.eyebrow}
        </p>
        <h2 className="mt-4 font-display text-[clamp(2.6rem,6.5vw,4.5rem)] font-black leading-[0.98] tracking-tight">
          {dict.method.title}
          <br />
          <span className="italic font-black text-accent">{dict.method.titleAccent}</span>
        </h2>

        <ol className="mt-14 divide-y divide-ink/10 border-t border-b border-ink/10">
          {dict.method.steps.map((step) => (
            <li key={step.num} className="group grid grid-cols-[auto_1fr] gap-x-5 py-7 sm:gap-x-10 sm:py-9 md:grid-cols-12">
              <div aria-hidden="true" className="select-none md:col-span-2">
                <span className="font-display text-[5rem] font-black leading-[0.8] text-ink/[0.09] transition-colors duration-300 group-hover:text-accent/30 sm:text-[7rem]">
                  {step.num}
                </span>
              </div>
              <div className="md:col-span-10 lg:col-span-9">
                <h3 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  {step.name}
                </h3>
                <p className="mt-3 max-w-2xl leading-relaxed text-ink-soft">{step.desc}</p>
                <ul className="mt-5 flex flex-wrap gap-2" aria-label="Exemples de tests">
                  {step.checks.map((check) => (
                    <li
                      key={check}
                      className="rounded-hard border border-ink/15 bg-surface px-2.5 py-1.5 font-mono text-[10px] font-medium tracking-wide text-ink/75 transition-colors duration-200 group-hover:border-accent/50"
                    >
                      {check}
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
