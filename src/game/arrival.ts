import type { GameState } from "@/game/store";

/**
 * Who goes straight into the room instead of seeing the terminal's signup screen: anyone who has
 * been through the intro, anyone who subscribed from this browser, and anyone holding an access token.
 */
export function skipsIntro(state: Pick<GameState, "seenIntro" | "signedUp" | "access">): boolean {
  return state.seenIntro || state.signedUp || Boolean(state.access);
}

/**
 * Replay the signup intro (the Mothership's typing, the form, the goodbye) even when this browser has
 * subscribed or been through it, without touching the save: `/?intro=1` or `/#intro`. For testing.
 */
export function wantsIntroReplay(location: Pick<Location, "search" | "hash">): boolean {
  return new URLSearchParams(location.search).get("intro") === "1" || location.hash === "#intro";
}
