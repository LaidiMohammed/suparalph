import { BadgeCheck, Check } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries";

const TRAFFIC: { text: string; cls: string }[] = [
  { text: "GET /rest/v1/profiles?select=id,email,role&limit=3 HTTP/1.1", cls: "text-accent" },
  { text: "Host: atelier-demo.supabase.co", cls: "text-sky-300/80" },
  { text: "apikey: <anon key>", cls: "text-sky-300/80" },
  { text: "", cls: "text-paper/85" },
  { text: "HTTP/1.1 200 OK", cls: "font-semibold text-emerald-300" },
  { text: "Content-Type: application/json", cls: "text-paper/45" },
  { text: "", cls: "text-paper/85" },
  { text: '[{"id":"u_0001","email":"m*****@atelier.example","role":"customer"},', cls: "text-paper/85" },
  { text: ' {"id":"u_0002","email":"j*****@atelier.example","role":"admin"}]', cls: "text-paper/85" },
];

export default function Evidence({ dict }: { dict: Dictionary }) {
  return (
    <section id="evidence" className="scroll-mt-20 bg-ink text-paper">
      <div className="mx-auto grid max-w-content gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-2 lg:gap-16">
        {/* Texte */}
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-signage text-accent">
            {dict.evidence.eyebrow}
          </p>
          <h2 className="mt-4 font-display text-[clamp(2.4rem,5.5vw,4rem)] font-black leading-[1.0] tracking-tight text-paper">
            {dict.evidence.title}
          </h2>
          <p className="mt-6 max-w-md leading-relaxed text-paper/65">{dict.evidence.body}</p>

          <ul className="mt-8 space-y-4">
            {dict.evidence.points.map((point) => (
              <li key={point} className="flex items-start gap-3 text-paper/80">
                <Check size={17} strokeWidth={2.6} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
                <span className="leading-snug">{point}</span>
              </li>
            ))}
          </ul>

          <div className="mt-10 inline-flex items-center gap-3 rounded-hard border border-pass/60 bg-pass/10 px-4 py-2.5">
            <BadgeCheck size={18} aria-hidden="true" className="text-emerald-400" />
            <span className="font-mono text-[10px] font-bold uppercase tracking-signage text-emerald-300">
              {dict.evidence.badge}
            </span>
          </div>
        </div>

        {/* Pièce à conviction */}
        <figure className="self-center overflow-hidden rounded-hard border border-paper/15 bg-[#1E1B17] shadow-dossier">
          <div className="flex items-center gap-2 border-b border-paper/10 px-4 py-3">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-critical/80" />
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-medium/80" />
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-pass/80" />
            <span className="ml-3 truncate font-mono text-[9px] uppercase tracking-signage text-paper/45">
              {dict.evidence.codeCaption}
            </span>
          </div>
          <pre className="codeblock overflow-x-auto p-5 leading-relaxed">
            <code>
              {TRAFFIC.map((line, i) => (
                <span key={i} className={`block ${line.cls}`}>
                  {line.text}
                </span>
              ))}
            </code>
          </pre>
          <figcaption className="border-t border-paper/10 px-4 py-3 font-mono text-[9px] uppercase tracking-signage text-paper/40">
            RLS-001 — profiles · {dict.evidence.badge}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
