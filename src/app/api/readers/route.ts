import { NextResponse } from "next/server";
import { readReaders, type Readers } from "@/lib/readers/live";

const TTL_MS = 60 * 60 * 1000;
let cached: { at: number; value: Readers } | null = null;

/** The total readership: live email counts when a Resend key is set (cached for an hour), else the saved numbers. */
export async function GET(request: Request) {
  // Reading the request keeps this route dynamic (it is never baked in at build time).
  if (request.method !== "GET") return new Response(null, { status: 405 });
  const now = Date.now();
  if (!cached || now - cached.at > TTL_MS) cached = { at: now, value: await readReaders() };
  return NextResponse.json(cached.value, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
