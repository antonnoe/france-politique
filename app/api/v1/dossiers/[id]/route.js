// GET /api/v1/dossiers/<id>: één volledig wetgevingsdossier (alleen lezen, versie 1). Alleen id's uit de vaste catalogus.
import { NextResponse } from "next/server";
import { leesDossier } from "../../../../../lib/dossiers/lezen.mjs";

export const dynamic = "force-dynamic";

export async function GET(_req, { params }) {
  const { id } = await params;
  const r = leesDossier(id);
  const kop = { "Access-Control-Allow-Origin": "*" };
  if (r.fout) return NextResponse.json({ error: r.fout === "onbekend" ? "Onbekend dossier" : "Dossier nog niet beschikbaar" }, { status: r.status, headers: { ...kop, "Cache-Control": "no-store" } });
  return NextResponse.json(r.dossier, { headers: { ...kop, "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
