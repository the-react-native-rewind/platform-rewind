import { verifyConfirmToken } from "@/lib/subscribe/confirm";
import { confirmResendContact } from "@/lib/subscribe/providers";
import { siteUrl } from "@/lib/subscribe/site";
import { redactEmail } from "@/lib/email";

function done(status: "ok" | "expired" | "invalid" | "error") {
  // The origin comes from configuration, not from the Host header.
  return Response.redirect(`${siteUrl()}/confirmed/${status}`, 303);
}

/**
 * A GET never confirms. Mail scanners open links on their own, so a GET (including links
 * from older emails) only forwards to the page with the Confirm button.
 */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (!token || token.length > 1024) return done("invalid");
  return Response.redirect(`${siteUrl()}/confirmed/pending?token=${encodeURIComponent(token)}`, 303);
}

/**
 * The Confirm button on /confirmed/pending posts the token here. A valid, unexpired token
 * adds the address to the Resend segment. Nothing is written before this.
 */
export async function POST(request: Request) {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > 4096) return done("invalid");

  let token = "";
  try {
    const form = await request.formData();
    const value = form.get("token");
    token = typeof value === "string" ? value : "";
  } catch {
    return done("invalid");
  }

  const secret = process.env.CONFIRM_SECRET?.trim();
  if (!secret || !token) return done("invalid");

  const checked = verifyConfirmToken(secret, token);
  if (!checked.ok) return done(checked.reason);

  const outcome = await confirmResendContact(checked.newsletter, checked.email);
  if (!outcome.configured || !outcome.ok) {
    console.error(`[platform-rewind] confirm failed for ${redactEmail(checked.email)} (${checked.newsletter})`);
    return done("error");
  }

  console.info(`[platform-rewind] confirmed ${redactEmail(checked.email)} for ${checked.newsletter}`);
  return done("ok");
}
