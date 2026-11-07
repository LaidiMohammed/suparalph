import { FileText } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export default function ScopeBand({ dict }: { dict: Dictionary }) {
  return (
    <section id="scope" className="scroll-mt-20 border-b hairline bg-paper-deep/70">
      <div className="mx-auto grid max-w-content gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-7">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-signage text-accent-ink">
            {dict.scope.eyebrow}
          </p>
          <h2 className="mt-4 font-display text-[clamp(2.6rem,7vw,4.6rem)] font-black leading-[0.98] tracking-tight">
            {dict.scope.title}
            <br />
            <span className="italic text-accent">{dict.scope.titleAccent}</span>
          </h2>
          <p className="mt-6 max-w-lg leading-relaxed text-ink-soft">{dict.scope.body}</p>

          <dl className="mt-10 divide-y divide-ink/10 border-t border-b border-ink/10">
            {dict.scope.rules.map((rule) => (
              <div key={rule.k} className="grid grid-cols-[auto_1fr] items-baseline gap-6 py-5">
                <dt className="w-36 shrink-0 font-mono text-[10px] font-bold uppercase tracking-signage text-ink">
                  {rule.k}
                </dt>
                <dd className="text-sm leading-relaxed text-ink-soft">{rule.v}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* scope.txt épinglé */}
        <div className="self-center lg:col-span-5">
          <div className="rotate-[1.25deg] rounded-hard border hairline bg-surface shadow-dossier transition-transform duration-500 hover:rotate-0">
            <div className="flex items-center gap-2 border-b hairline bg-paper px-4 py-2.5">
              <FileText size={14} aria-hidden="true" className="text-accent-ink" />
              <span className="font-mono text-[11px] font-bold text-ink">scope.txt</span>
              <span className="ml-auto font-mono text-[9px] uppercase tracking-signage text-ink/40">
                racine du backend
              </span>
            </div>
            <pre className="codeblock overflow-x-auto p-5 text-ink-soft">
              <code>
                <span className="text-ink/40"># scope.txt — cibles autorisées</span>
                {"\n"}
                <span className="text-ink/40"># une URL par ligne, préfixé https://</span>
                {"\n\n"}
                https://atelier-demo.supabase.co
                {"\n"}
                https://ma-base-staging.supabase.co
                {"\n"}
                http://localhost:54321
                {"\n\n"}
                <span className="text-ink/40"># toute autre cible → 403 avant</span>
                {"\n"}
                <span className="text-ink/40"># le premier paquet envoyé</span>
              </code>
            </pre>
            <div className="border-t hairline px-4 py-2.5">
              <p className="font-mono text-[9px] uppercase leading-relaxed tracking-signage text-ink/45">
                Application côté backend — le front n’est qu’un miroir
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
