// GET /api/v1/terugknop?id=<nieuws-id>: bevestigt of een id een gepubliceerd nieuwsbericht is.
// Geeft nooit een doorverwijzing en accepteert nooit een vrije url.
import { NextResponse } from "next/server";
import { valideerTerugknop } from "../../../../lib/context/terugknop.mjs";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const id = new URL(req.url).searchParams.get("id");
  return NextResponse.json(await valideerTerugknop(id), { headers: { "Cache-Control": "no-store" } });
}
