import { GROUP_WANTS, type GroupApplication } from "@/lib/group/apply";
import { providerRequest } from "@/lib/subscribe/http";

function label(id: string): string {
  return GROUP_WANTS.find((item) => item.id === id)?.label ?? id;
}

/** Plain letter Luke and Kuro can read in an inbox. */
export function groupLetter(app: GroupApplication): { subject: string; text: string } {
  return {
    subject: `Group signup: ${app.name}`,
    text: [
      `${app.name} <${app.email}>`,
      `${app.role} at ${app.workplace}`,
      "",
      "Working on",
      app.workingOn,
      "",
      "Wants from the group",
      app.wants.map(label).join("\n"),
      app.wantsNote ? `\n${app.wantsNote}` : "",
      "",
      `Agentic era: ${app.agentic}/10`,
      `Getting work in front of people: ${app.marketing}/10`,
      `Will give feedback: ${app.feedback ? "yes" : "no"}`,
      `Will write guest posts: ${app.guestPost ? "yes" : "no"}`,
    ]
      .filter((line) => line !== "")
      .join("\n"),
  };
}

const DEFAULT_INBOXES = ["luke@thereactnativerewind.com", "fran@thereactnativerewind.com"];

export function notifyRecipients(env: NodeJS.ProcessEnv): string[] {
  const set = env.GROUP_NOTIFY_TO?.trim();
  const raw = set ? set.split(",") : DEFAULT_INBOXES;
  return raw.map((item) => item.trim()).filter(Boolean);
}

/** Sends one email to every address in GROUP_NOTIFY_TO. Skips when mail is not configured. */
export async function emailGroupSignup(app: GroupApplication, env: NodeJS.ProcessEnv = process.env): Promise<"sent" | "skipped" | "failed"> {
  const key = env.RESEND_API_KEY?.trim();
  const from = env.CONFIRM_FROM?.trim();
  const to = notifyRecipients(env);
  if (!key || !from || to.length === 0) return "skipped";

  const letter = groupLetter(app);
  try {
    const sent = await providerRequest("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ from, to, subject: letter.subject, text: letter.text }),
    });
    return sent.status >= 200 && sent.status < 300 ? "sent" : "failed";
  } catch {
    return "failed";
  }
}
