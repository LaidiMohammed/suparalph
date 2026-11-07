import { NextResponse } from "next/server";
import { FINDINGS_BY_PHASE } from "@/lib/mock/findings";

/**
 * POST /api/scan/rls — contrat du backend FastAPI (Milestone 2).
 * Version mock : renvoie le catalogue de preuves RLS du lab, après 300 ms.
 * Le vrai backend lira /rest/v1/* avec la clé anon (lecture seule + canari si autorisé).
 */
export async function POST(req: Request) {
  let body: { target?: string; anonKey?: string; credential?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const target = (body.target ?? "").trim();
  if (!target.startsWith("http")) {
    return NextResponse.json({ error: "invalid_target" }, { status: 422 });
  }

  await new Promise((r) => setTimeout(r, 300));

  return NextResponse.json(
    {
      mock: true,
      id: `rls_${Date.now().toString(36)}`,
      target,
      phase: "rls",
      findings: FINDINGS_BY_PHASE.rls,
      summary: "Synthèse déléguée à l'agent Rapport (Groq / Gemini) — voir /api/report/{id}",
    },
    { headers: { "x-suparalph-mock": "true" } },
  );
}
