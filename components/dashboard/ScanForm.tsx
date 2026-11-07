"use client";

import { useState } from "react";
import { Globe, Eye, EyeOff, ShieldCheck, TriangleAlert, CircleStop, Play, KeyRound, FileKey2 } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { CredType, ScanConfig, ScanType } from "@/lib/mock/types";

interface ScanFormProps {
  dict: Dictionary;
  running: boolean;
  onStart: (config: ScanConfig) => void;
  onCancel: () => void;
}

export default function ScanForm({ dict, running, onStart, onCancel }: ScanFormProps) {
  const [target, setTarget] = useState("https://atelier-demo.supabase.co");
  const [scanType, setScanType] = useState<ScanType>("full");
  const [credType, setCredType] = useState<CredType>("jwt");
  const [credential, setCredential] = useState("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.demo-signature-placeholder");
  const [showCred, setShowCred] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [attempted, setAttempted] = useState(false);

  const trimmedTarget = target.trim();
  const trimmedCred = credential.trim();
  const targetOk = /^https?:\/\/[^\s/?#]+(\.[^\s/?#]+)+/.test(trimmedTarget);
  const credOk = trimmedCred.startsWith("eyJ") && trimmedCred.length >= 30;
  const formOk = targetOk && credOk && authorized;

  const submit = () => {
    setAttempted(true);
    if (!formOk || running) return;
    onStart({ target: trimmedTarget, type: scanType, credType });
  };

  const types: { value: ScanType; label: string }[] = [
    { value: "full", label: dict.app.form.typeFull },
    { value: "jwt", label: dict.app.form.typeJwt },
    { value: "rls", label: dict.app.form.typeRls },
  ];

  return (
    <section
      aria-labelledby="new-scan-heading"
      className="rounded-hard border hairline bg-surface p-5"
    >
      <div className="flex items-center justify-between border-b hairline pb-3">
        <h2
          id="new-scan-heading"
          className="font-mono text-[10px] font-bold uppercase tracking-signage text-ink"
        >
          {dict.app.form.heading}
        </h2>
        <span aria-hidden="true" className="font-mono text-[9px] uppercase tracking-signage text-ink/35">
          form — 01
        </span>
      </div>

      <fieldset disabled={running} className="mt-4 space-y-4 disabled:opacity-60">
        {/* Cible */}
        <div>
          <label
            htmlFor="target"
            className="mb-1.5 block font-mono text-[9px] font-semibold uppercase tracking-signage text-ink/55"
          >
            {dict.app.form.targetLabel}
          </label>
          <div className="relative">
            <Globe size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" />
            <input
              id="target"
              name="target"
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder={dict.app.form.targetPlaceholder}
              className="w-full rounded-hard border hairline bg-paper py-2.5 pl-9 pr-3 font-mono text-[13px] text-ink placeholder:text-ink/30 focus:border-accent"
            />
          </div>
          {attempted && !targetOk && (
            <p className="mt-1.5 flex items-center gap-1.5 font-mono text-[10px] leading-snug text-critical">
              <TriangleAlert size={11} aria-hidden="true" />
              {dict.app.form.targetInvalid}
            </p>
          )}
        </div>

        {/* Type de scan */}
        <div>
          <span className="mb-1.5 block font-mono text-[9px] font-semibold uppercase tracking-signage text-ink/55">
            {dict.app.form.typeLabel}
          </span>
          <div role="group" className="grid grid-cols-3 overflow-hidden rounded-hard border border-ink/20">
            {types.map((t, i) => (
              <button
                key={t.value}
                type="button"
                aria-pressed={scanType === t.value}
                onClick={() => setScanType(t.value)}
                className={`px-2 py-2.5 font-mono text-[11px] font-bold uppercase tracking-signage transition-colors duration-150 ${
                  scanType === t.value ? "bg-ink text-paper" : "bg-paper text-ink/55 hover:text-ink"
                } ${i > 0 ? "border-l border-ink/20" : ""}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Type d'identifiant */}
        <div role="group" aria-label="Type d'identifiant" className="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={credType === "jwt"}
            onClick={() => setCredType("jwt")}
            className={`flex items-center justify-center gap-2 rounded-hard border px-3 py-2.5 font-mono text-[10px] font-bold uppercase tracking-signage transition-colors duration-150 ${
              credType === "jwt" ? "border-ink bg-ink text-paper" : "border-ink/20 bg-paper text-ink/55 hover:border-ink/40 hover:text-ink"
            }`}
          >
            <FileKey2 size={13} aria-hidden="true" />
            JWT
          </button>
          <button
            type="button"
            aria-pressed={credType === "anon"}
            onClick={() => setCredType("anon")}
            className={`flex items-center justify-center gap-2 rounded-hard border px-3 py-2.5 font-mono text-[10px] font-bold uppercase tracking-signage transition-colors duration-150 ${
              credType === "anon" ? "border-ink bg-ink text-paper" : "border-ink/20 bg-paper text-ink/55 hover:border-ink/40 hover:text-ink"
            }`}
          >
            <KeyRound size={13} aria-hidden="true" />
            {dict.app.form.credLabelAnon}
          </button>
        </div>

        {/* Identifiant */}
        <div>
          <label
            htmlFor="credential"
            className="mb-1.5 block font-mono text-[9px] font-semibold uppercase tracking-signage text-ink/55"
          >
            {credType === "jwt" ? dict.app.form.credLabelJwt : dict.app.form.credLabelAnon}
          </label>
          <div className="relative">
            <textarea
              id="credential"
              name="credential"
              rows={3}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              value={credential}
              onChange={(e) => setCredential(e.target.value)}
              placeholder={credType === "jwt" ? dict.app.form.credPlaceholderJwt : dict.app.form.credPlaceholderAnon}
              className={`w-full resize-none overflow-x-auto whitespace-pre rounded-hard border hairline bg-paper py-2.5 pl-3 pr-20 font-mono text-[11px] leading-relaxed text-ink placeholder:text-ink/30 focus:border-accent ${
                showCred ? "" : "[-webkit-text-security:disc]"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowCred((v) => !v)}
              className="absolute right-2 top-2 inline-flex items-center gap-1.5 rounded-hard border border-ink/15 bg-surface px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-signage text-ink/55 transition-colors hover:border-ink/40 hover:text-ink"
            >
              {showCred ? <EyeOff size={11} aria-hidden="true" /> : <Eye size={11} aria-hidden="true" />}
              {showCred ? dict.app.form.hide : dict.app.form.show}
            </button>
          </div>
          {attempted && !credOk && (
            <p className="mt-1.5 flex items-center gap-1.5 font-mono text-[10px] leading-snug text-critical">
              <TriangleAlert size={11} aria-hidden="true" />
              {dict.app.form.credTooShort}
            </p>
          )}
        </div>

        {/* Autorisation */}
        <div className="rounded-hard border border-accent/40 bg-accent/5 px-3 py-3">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={authorized}
              onChange={(e) => setAuthorized(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-accent"
            />
            <span className="text-[12px] leading-snug text-ink-soft">{dict.app.form.authLabel}</span>
          </label>
          {attempted && !authorized && (
            <p className="mt-2 flex items-center gap-1.5 font-mono text-[10px] text-critical">
              <TriangleAlert size={11} aria-hidden="true" />
              {dict.app.form.authRequired}
            </p>
          )}
        </div>
      </fieldset>

      {/* Action */}
      <div className="mt-4 border-t hairline pt-4">
        {running ? (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex w-full items-center justify-center gap-2 rounded-hard border-2 border-critical px-4 py-3.5 font-mono text-[11px] font-bold uppercase tracking-signage text-critical transition-colors duration-200 hover:bg-critical hover:text-paper"
          >
            <CircleStop size={15} aria-hidden="true" />
            {dict.app.form.cancel}
          </button>
        ) : (
          <button
            type="button"
            onClick={submit}
            disabled={attempted && !formOk}
            className="group inline-flex w-full items-center justify-center gap-2 rounded-hard bg-ink px-4 py-3.5 font-mono text-[11px] font-bold uppercase tracking-signage text-paper transition-colors duration-200 hover:bg-accent-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Play size={15} strokeWidth={2.5} aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-0.5" />
            {dict.app.form.submit}
          </button>
        )}
        <p className="mt-3 flex items-center justify-center gap-2 font-mono text-[8px] uppercase leading-relaxed tracking-signage text-ink/40">
          <ShieldCheck size={11} aria-hidden="true" className="shrink-0 text-pass" />
          JWT · RLS · Rapport — prouvé par exploitation
        </p>
      </div>
    </section>
  );
}
