/**
 * Small guards shared by the POST routes.
 */

/** Signup and confirm bodies are tiny. 2 KB is far more than either needs. */
export const MAX_BODY_BYTES = 2048;

/**
 * Reads the body as a stream and stops as soon as it passes `limit` bytes.
 * Content-Length is only a hint for an early answer: a client can omit it or lie,
 * so the real cap is the byte count actually read.
 */
export async function readCappedBody(request: Request, limit: number = MAX_BODY_BYTES): Promise<string | "too-large"> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > limit) return "too-large";
  if (!request.body) return "";

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel().catch(() => {});
      return "too-large";
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

/**
 * True for a request a browser marks as coming from another site. Same-origin,
 * same-site, "none" (typed or bookmarked) and a missing header (older browsers,
 * curl, tests) are all allowed.
 */
export function isCrossSite(request: Request): boolean {
  return request.headers.get("sec-fetch-site")?.trim().toLowerCase() === "cross-site";
}
