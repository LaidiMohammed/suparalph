import { NextResponse } from "next/server";
import { MOCK_FINDINGS } from "@/lib/mock/findings";
import type { Severity, ScanResult } from "@/lib/mock/types";

/**
 * GET /api/report/{id} — contrat du backend FastAPI (Milestone 2).
 * Version mock : génère un rapport complet à la volée (aucune persistance,
 * exactement comme le vrai backend — mémoire de session uniquement).
 */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const findings = MOCK_FINDINGS;
  const summary: Record<Severity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
    pass: 0,
  };
  for (const f of findings) summary[f.severity] += 1;

  const report: ScanResult = {
    id: params.id,
    targetHost: "atelier-demo.supabase.co",
    type: "full",
    credType: "jwt",
    locale: "fr",
    startedAt: Date.now() - 15000,
    finishedAt: Date.now(),
    findings,
    summary,
  };

  return NextResponse.json(
    {
      mock: true,
      ...report,
      exports: {
        json: `/api/report/${params.id}`,
        markdown: "généré côté client (Export Markdown dans /app)",
      },
    },
    { headers: { "x-suparalph-mock": "true" } },
  );
}
