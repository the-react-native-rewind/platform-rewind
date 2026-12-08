import { verifyConfirmToken } from "@/lib/subscribe/confirm";
import { confirmResendContact } from "@/lib/subscribe/providers";
import { siteUrl } from "@/lib/subscribe/site";
import { redactEmail } from "@/lib/email";

function done(status: "ok" | "expired" | "invalid" | "error") {
  // The origin comes from configuration, not from the Host header.
  return Response.redirect(`${siteUrl()}/confirmed/${status}`, 303);
}

/**
 * The link in the confirmation email. A valid, unexpired token adds the address to the
 * Resend segment. Nothing is written before this click.
 */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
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
