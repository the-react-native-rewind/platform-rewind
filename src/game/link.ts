/**
 * Reads one parameter from the URL fragment (`#rw=…`, `#access=…`) and removes the fragment from
 * the address bar. Tokens only ever travel in the fragment: browsers never send it to a server,
 * so it stays out of request logs, analytics and Referer headers. A `?rw=` query is ignored.
 */
type Loc = Pick<Location, "hash" | "pathname" | "search">;
type Hist = Pick<History, "replaceState">;

export function takeFragmentParam(location: Loc, history: Hist, name: string): string | null {
  const params = new URLSearchParams(location.hash.replace(/^#/, ""));
  const value = params.get(name);
  if (value === null) return null;
  params.delete(name);
  const rest = params.toString();
  history.replaceState(null, "", `${location.pathname}${location.search}${rest ? `#${rest}` : ""}`);
  return value || null;
}

/** The lists inside an access token, for display only. The server is what checks the signature. */
export function listsInToken(token: string): string[] {
  try {
    const body = token.split(".")[0] ?? "";
    const claims = JSON.parse(atob(body.replace(/-/g, "+").replace(/_/g, "/"))) as { l?: unknown };
    return Array.isArray(claims.l) ? claims.l.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

/**
 * True when the page was opened with no referrer or from this same origin. /confirmed/ok is
 * reached from the confirm form (whose page sends no referrer), so a token arriving from another
 * site's link is someone else's and is ignored.
 */
export function referrerAllowed(referrer: string, origin: string): boolean {
  if (!referrer) return true;
  try {
    return new URL(referrer).origin === origin;
  } catch {
    return false;
  }
}
