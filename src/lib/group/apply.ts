import { normalizeEmail } from "@/lib/email";

export const GROUP_WANTS = [
  { id: "feedback", label: "Feedback on what I'm building" },
  { id: "agents", label: "Adapting how I work with agents" },
  { id: "audience", label: "Getting my work in front of people" },
  { id: "people", label: "Meeting other developers" },
  { id: "writing", label: "Writing for The Platform Rewind" },
] as const;

const WANT_IDS = new Set<string>(GROUP_WANTS.map((item) => item.id));

export type GroupApplication = {
  name: string;
  email: string;
  workplace: string;
  role: string;
  workingOn: string;
  moveForward: string;
  wants: string[];
  wantsNote: string;
  agentic: number;
  marketing: number;
  feedback: boolean;
  guestPost: boolean;
};

const TEXT = 240;
const PARAGRAPH = 1200;

function text(value: unknown, max = TEXT): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (!trimmed || trimmed.length > max) return null;
  return trimmed;
}

function paragraph(value: unknown, max = PARAGRAPH): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\r\n/g, "\n").trim();
  if (!trimmed || trimmed.length > max) return null;
  return trimmed;
}

function optionalParagraph(value: unknown, max = PARAGRAPH): string | null {
  if (value == null || value === "") return "";
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\r\n/g, "\n").trim();
  if (trimmed.length > max) return null;
  return trimmed;
}

function wants(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const picked = value.filter((item): item is string => typeof item === "string" && WANT_IDS.has(item));
  if (picked.length !== value.length || new Set(picked).size !== picked.length) return null;
  return picked;
}

function score(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isInteger(n) || n < 1 || n > 10) return null;
  return n;
}

function flag(value: unknown): boolean | null {
  if (value === true || value === "yes") return true;
  if (value === false || value === "no") return false;
  return null;
}

/** Parses a finished group form. A no on either commitment is still a valid application. */
export function parseGroupApplication(body: Record<string, unknown>): GroupApplication | string {
  const name = text(body.name, 80);
  if (!name) return "Enter your name.";
  const email = normalizeEmail(body.email);
  if (!email) return "Enter a valid email address.";
  const workplace = text(body.workplace, 120);
  if (!workplace) return "Say where you work.";
  const role = text(body.role, 120);
  if (!role) return "Say what you do.";
  const workingOn = paragraph(body.workingOn);
  if (!workingOn) return "Say what you're working on.";
  const moveForward = workingOn;
  const picked = wants(body.wants);
  if (!picked) return "Pick at least one thing you want from the group.";
  const wantsNote = optionalParagraph(body.wantsNote);
  if (wantsNote === null) return "Keep the extra note shorter.";
  const agentic = score(body.agentic);
  if (agentic === null) return "Rate the agentic era from 1 to 10.";
  const marketing = score(body.marketing);
  if (marketing === null) return "Rate getting work in front of people from 1 to 10.";
  const feedback = flag(body.feedback);
  if (feedback === null) return "Say whether you'll give feedback.";
  const guestPost = flag(body.guestPost);
  if (guestPost === null) return "Say whether you'll write guest posts.";
  return { name, email, workplace, role, workingOn, moveForward, wants: picked, wantsNote, agentic, marketing, feedback, guestPost };
}
