// GET /api/v1/dossiers: lijst van de wetgevingsdossiers (alleen lezen, versie 1). Uit de gevalideerde opslag, geen live bron.
import { NextResponse } from "next/server";
import { lijstDossiers } from "../../../../lib/dossiers/lezen.mjs";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ version: 1, gegenereerdOp: new Date().toISOString(), dossiers: lijstDossiers() }, {
    headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400", "Access-Control-Allow-Origin": "*" }
  });
}
