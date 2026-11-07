import { NextResponse } from "next/server";
import { FINDINGS_BY_PHASE } from "@/lib/mock/findings";

/**
 * POST /api/scan/jwt — contrat du backend FastAPI (Milestone 2).
 * Version mock : renvoie le catalogue de preuves JWT du lab, après 300 ms.
 * Le vrai backend décodera le token, testera alg=none / confusion et forgera le sub.
 */
export async function POST(req: Request) {
  let body: { target?: string; token?: string; credential?: string } = {};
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
      id: `jwt_${Date.now().toString(36)}`,
      target,
      phase: "jwt",
      findings: FINDINGS_BY_PHASE.jwt,
      summary: "Synthèse déléguée à l'agent Rapport (Groq / Gemini) — voir /api/report/{id}",
    },
    { headers: { "x-suparalph-mock": "true" } },
  );
}
