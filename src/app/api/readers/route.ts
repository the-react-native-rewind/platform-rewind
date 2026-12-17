import { NextResponse } from "next/server";
import { readersCache } from "@/lib/readers/live";

const readers = readersCache();

/**
 * The total readership: live email counts when a Resend key is set (kept an hour; the saved numbers
 * after a failure only five minutes), else the saved numbers. One Resend read at a time per instance.
 */
export async function GET(request: Request) {
  // Reading the request keeps this route dynamic (it is never baked in at build time).
  if (request.method !== "GET") return new Response(null, { status: 405 });
  return NextResponse.json(await readers(), { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
