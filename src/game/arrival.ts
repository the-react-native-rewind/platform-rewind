import type { GameState } from "@/game/store";

/**
 * Who goes straight into the room instead of seeing the terminal's signup screen: anyone who has
 * been through the intro, anyone who subscribed from this browser, and anyone holding an access token.
 */
export function skipsIntro(state: Pick<GameState, "seenIntro" | "signedUp" | "access">): boolean {
  return state.seenIntro || state.signedUp || Boolean(state.access);
}
