/**
 * What the browser needs for the terminal's small "N Earthlings" count: the saved total to show first,
 * and how to show a number. The sources behind it (with their notes) are server-only, in
 * src/lib/readers/sources.ts; /api/readers adds them up, with the email count read live from Resend.
 */

/** The saved total, shown until /api/readers answers. Kept equal to readersTotal() by a test. */
export const FALLBACK_TOTAL = 2620;

/** The counter shows only with a real number to show. */
export const showReaders = (total: number) => Number.isFinite(total) && total > 0;

/** 863 -> "863", 1234 -> "1,234" (fixed format, so the server and the browser agree). */
export function formatReaders(total: number): string {
  return String(Math.round(total)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
