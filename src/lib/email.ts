const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const email = value.trim().toLowerCase();
  if (email.length < 3 || email.length > 254 || !EMAIL_PATTERN.test(email) || !hasSaneParts(email)) {
    return null;
  }

  return email;
}

function hasSaneParts(email: string): boolean {
  const [local = "", domain = ""] = email.split("@");
  return (
    local.length <= 64 &&
    !local.startsWith(".") &&
    !local.endsWith(".") &&
    !email.includes("..") &&
    !domain.startsWith(".") &&
    !domain.startsWith("-") &&
    !domain.endsWith(".") &&
    !/[\u0000-\u001f\u007f<>(),;:"\\[\]]/.test(email)
  );
}

export function redactEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) {
    return "[redacted]";
  }
  return `${local.slice(0, 1)}***@${domain}`;
}
