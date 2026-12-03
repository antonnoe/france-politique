// GET /api/v1/gezondheid: openbare gezondheid per bron, door de Cockpit uit te lezen.
import { NextResponse } from "next/server";
import { bouwGezondheid } from "../../../../lib/gezondheid.mjs";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET() {
  return NextResponse.json(await bouwGezondheid(), {
    headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600", "Access-Control-Allow-Origin": "*" }
  });
}
