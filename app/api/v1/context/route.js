// GET /api/v1/context: het contextregister (alleen lezen, met versie).
import { NextResponse } from "next/server";
import { bouwRegister } from "../../../../lib/context/register.mjs";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(bouwRegister(), {
    headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400", "Access-Control-Allow-Origin": "*" }
  });
}
