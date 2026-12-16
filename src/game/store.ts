"use client";

import { useSyncExternalStore } from "react";

/**
 * Everything the game remembers, in one localStorage key. None of it is secret: the access token
 * only opens the chat.
 */
export type ChatLine = { role: "user" | "assistant"; content: string };

export type GameState = {
  access: string | null;
  lists: string[];
  seenIntro: boolean;
  chat: ChatLine[];
  source: "site" | "trnr" | "tar" | null;
  /** Signed up here. The access token may still be pending the confirmation email. */
  signedUp: boolean;
  /** Read LOG 000 in the chamber under the floor. A bonus find. */
  foundLog: boolean;
  /** Numbered logs kept beyond LOG 000: 002 on the bridge deck, 004 on the clean floor, 005 under the hole's rim. */
  logs: number[];
  /** Star pictures lit through the telescope, by id. A keepsake of the night sky, nothing more. */
  constellations: string[];
  /** Where the beanbag was shoved to (revealing the hole), or null if it still sits at home. */
  beanbag: { dx: number; dy: number } | null;
};

const KEY = "tpr.v1";
const EVENT = "tpr:state";

const empty: GameState = { access: null, lists: [], seenIntro: false, chat: [], source: null, signedUp: false, foundLog: false, logs: [], constellations: [], beanbag: null };

let cachedRaw: string | null | undefined;
let cached: GameState = empty;

/** Only the four real shoves are accepted, so a hand-edited save cannot put the beanbag somewhere odd. */
const SHOVES = [
  { dx: -28, dy: 0 },
  { dx: 28, dy: 0 },
  { dx: 0, dy: -24 },
  { dx: 0, dy: 24 },
];

/** Only log numbers that exist can be kept, so a hand-edited save cannot hold LOG 999. */
export function parseLogs(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 5))).sort((a, b) => a - b);
}

function parseBeanbag(value: unknown): GameState["beanbag"] {
  if (!value || typeof value !== "object") return null;
  const { dx, dy } = value as { dx?: unknown; dy?: unknown };
  return SHOVES.find((shove) => shove.dx === dx && shove.dy === dy) ?? null;
}

function parse(raw: string | null): GameState {
  if (!raw) return empty;
  try {
    const value = JSON.parse(raw) as Partial<GameState>;
    return {
      access: typeof value.access === "string" ? value.access : null,
      lists: Array.isArray(value.lists) ? value.lists.filter((item) => typeof item === "string") : [],
      seenIntro: value.seenIntro === true,
      chat: Array.isArray(value.chat)
        ? value.chat
            .filter((line): line is ChatLine => !!line && (line.role === "user" || line.role === "assistant") && typeof line.content === "string")
            .slice(-24)
        : [],
      signedUp: value.signedUp === true,
      foundLog: value.foundLog === true,
      logs: parseLogs(value.logs),
      constellations: Array.isArray(value.constellations)
        ? Array.from(new Set(value.constellations.filter((item): item is string => typeof item === "string"))).slice(0, 24)
        : [],
      beanbag: parseBeanbag(value.beanbag),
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

export function addLog(n: number) {
  updateGame((state) => (state.logs.includes(n) ? state : { ...state, logs: [...state.logs, n].sort((a, b) => a - b) }));
}

export function addConstellation(id: string) {
  updateGame((state) => (state.constellations.includes(id) ? state : { ...state, constellations: [...state.constellations, id] }));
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
