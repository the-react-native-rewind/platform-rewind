"use client";

import { BEANBAG_STEP, beanbagFlush, canPlaceBeanbag } from "@/game/room";
import { useSyncExternalStore } from "react";

/**
 * Everything the game remembers, in one localStorage key. None of it is secret: the access token
 * only opens the chat, and the shards are a game, not a prize (shard 6 and the box are checked on
 * the server in a later phase).
 */
export type ChatLine = { role: "user" | "assistant"; content: string };

export type GameState = {
  access: string | null;
  lists: string[];
  shards: number[];
  seenIntro: boolean;
  chat: ChatLine[];
  source: "site" | "trnr" | "tar" | null;
  /** Signed up here. The access token may still be pending the confirmation email. */
  signedUp: boolean;
  /** Read LOG 000 in the chamber under the floor. A bonus: it does not count as a shard. */
  foundLog: boolean;
  /** Where the beanbag was shoved to (revealing the hole), or null if it still sits at home. */
  beanbag: { dx: number; dy: number } | null;
  /** The vent cover is off: the cadet has been out through it. */
  vent: boolean;
};

const KEY = "tpr.v1";
const EVENT = "tpr:state";

const empty: GameState = { access: null, lists: [], shards: [], seenIntro: false, chat: [], source: null, signedUp: false, foundLog: false, beanbag: null, vent: false };

let cachedRaw: string | null | undefined;
let cached: GameState = empty;

/**
 * The beanbag sits on a grid of BEANBAG_STEP from home. A save from before the grid (shoves of 28 and
 * 24 px) is snapped to it; anything that would put the beanbag inside a wall or a machine is dropped.
 */
export function parseBeanbag(value: unknown): GameState["beanbag"] {
  if (!value || typeof value !== "object") return null;
  const { dx, dy } = value as { dx?: unknown; dy?: unknown };
  if (typeof dx !== "number" || typeof dy !== "number" || !Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  // A beanbag shoved flush against a wall sits off the grid; keep it there. Anything else is snapped on.
  const exact = { dx: Math.round(dx), dy: Math.round(dy) };
  if (beanbagFlush(exact)) return exact;
  const snap = (n: number) => Math.round(n / BEANBAG_STEP) * BEANBAG_STEP;
  const offset = { dx: snap(dx), dy: snap(dy) };
  return canPlaceBeanbag(offset, true) ? offset : null;
}

function parse(raw: string | null): GameState {
  if (!raw) return empty;
  try {
    const value = JSON.parse(raw) as Partial<GameState>;
    return {
      access: typeof value.access === "string" ? value.access : null,
      lists: Array.isArray(value.lists) ? value.lists.filter((item) => typeof item === "string") : [],
      shards: Array.isArray(value.shards) ? value.shards.filter((item) => Number.isInteger(item) && item >= 1 && item <= 6) : [],
      seenIntro: value.seenIntro === true,
      chat: Array.isArray(value.chat)
        ? value.chat
            .filter((line): line is ChatLine => !!line && (line.role === "user" || line.role === "assistant") && typeof line.content === "string")
            .slice(-24)
        : [],
      signedUp: value.signedUp === true,
      foundLog: value.foundLog === true,
      beanbag: parseBeanbag(value.beanbag),
      vent: value.vent === true,
      source: value.source === "trnr" || value.source === "tar" || value.source === "site" ? value.source : null,
    };
  } catch {
    return empty;
  }
}

function read(): GameState {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    raw = null;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parse(raw);
  }
  return cached;
}

export function updateGame(change: (state: GameState) => GameState) {
  const next = change(read());
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode: the game still works for this visit.
    cachedRaw = JSON.stringify(next);
    cached = next;
  }
  window.dispatchEvent(new Event(EVENT));
}

export function addShard(shard: number) {
  updateGame((state) => (state.shards.includes(shard) ? state : { ...state, shards: [...state.shards, shard].sort() }));
}

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function useGame(): GameState {
  return useSyncExternalStore(subscribe, read, () => empty);
}

export function readGame(): GameState {
  return read();
}

const motionQuery = "(prefers-reduced-motion: reduce)";

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (callback) => {
      const list = window.matchMedia(motionQuery);
      list.addEventListener("change", callback);
      return () => list.removeEventListener("change", callback);
    },
    () => window.matchMedia(motionQuery).matches,
    () => false,
  );
}
