// GET /api/v1/<soort>: alle live bronnen en de statische kennis, als versie 1.
import { NextResponse } from "next/server";
import { getAssembly, getNews, getElection, getDeputies, getEuroparl } from "../../../../lib/live.mjs";
import { institutions, glossary, checked, sources } from "../../../../lib/knowledge.mjs";

export const dynamic = "force-dynamic";

export async function GET(req, { params }) {
  const { kind } = await params;
  let data;
  if (kind === "assembly") data = await getAssembly();
  else if (kind === "deputies") data = await getDeputies();
  else if (kind === "europarl") data = await getEuroparl();
  else if (kind === "news") {
    const channel = new URL(req.url).searchParams.get("channel");
    if (channel && !["infofrankrijk", "infopoche"].includes(channel)) return NextResponse.json({ error: "Ongeldig kanaal" }, { status: 400 });
    data = await getNews(channel);
  }
  else if (["candidates", "programmes", "measures"].includes(kind)) data = await getElection(kind);
  else if (kind === "knowledge") data = { status: "snapshot", checked, institutions, glossary, sources };
  else return NextResponse.json({ error: "Onbekende bron" }, { status: 404 });
  // Nieuws blijft kort vers; de overige bronnen veranderen hooguit per dag: de rand serveert direct en ververst op de achtergrond.
  const cache = kind === "news" ? "public, s-maxage=60, stale-while-revalidate=600" : "public, s-maxage=900, stale-while-revalidate=86400";
  return NextResponse.json({ version: 1, ...data }, { headers: { "Cache-Control": data?.status === "unavailable" ? "no-store" : cache } });
}
