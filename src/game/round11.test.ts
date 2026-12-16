import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { skipsIntro } from "@/game/arrival";
import {
  CHAR_MS,
  emptyAtMs,
  fallAt,
  fallOf,
  GOODBYE_LINES,
  GOODBYE_TEXT,
  GREEN_FALL_AT_MS,
  HOLD_MS,
  MESSAGE_LENGTH,
  SNAP,
  STILL_MS,
  totalMs,
  typedCount,
  typedLines,
  typeStartMs,
} from "@/game/goodbye";

const src = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
describe("goodbye: the message", () => {
  it("is short, plain and says what happens next", () => {
    expect(GOODBYE_TEXT).toBe("Transmission received. Check your inbox to confirm. Talk soon, human.");
    expect(GOODBYE_LINES.length).toBeLessThanOrEqual(3);
    expect(GOODBYE_TEXT.length).toBeLessThan(80);
    expect(MESSAGE_LENGTH).toBe(GOODBYE_LINES.join("").length);
  });

  it("types out one character at a time, line by line, ending on the full message", () => {
    expect(typedLines(0)).toEqual(["", "", ""]);
    expect(typedLines(5)).toEqual(["Trans", "", ""]);
    const first = GOODBYE_LINES[0]?.length ?? 0;
    expect(typedLines(first + 3)).toEqual([GOODBYE_LINES[0], "Che", ""]);
    expect(typedLines(MESSAGE_LENGTH)).toEqual([...GOODBYE_LINES]);
    let last = 0;
    for (let t = 0; t < 6000; t += 20) {
      const count = typedCount(t, 1000);
      expect(count - last).toBeLessThanOrEqual(1);
      expect(count).toBeGreaterThanOrEqual(last);
      last = count;
    }
    expect(typedCount(0, 1000)).toBe(0);
    expect(typedCount(1e6, 1000)).toBe(MESSAGE_LENGTH);
  });
});

describe("goodbye: the timing", () => {
  it("gives the bright letters a beat alone, then empties the screen, then types", () => {
    for (const height of [844, 900, 1366]) {
      expect(GREEN_FALL_AT_MS).toBeGreaterThan(1200);
      expect(emptyAtMs(height)).toBeGreaterThan(GREEN_FALL_AT_MS);
      expect(typeStartMs(height)).toBeGreaterThan(emptyAtMs(height));
      expect(totalMs(height)).toBe(typeStartMs(height) + MESSAGE_LENGTH * CHAR_MS + HOLD_MS);
    }
  });

  it("holds briefly on the message, and is over in a few seconds", () => {
    expect(HOLD_MS).toBeGreaterThanOrEqual(1500);
    expect(HOLD_MS).toBeLessThanOrEqual(2500);
    expect(totalMs(900)).toBeLessThan(9000);
    expect(STILL_MS).toBeLessThanOrEqual(3000);
  });
});

describe("goodbye: the fall", () => {
  const height = 900;
  const spots = Array.from({ length: 80 }, (_, i) => ({ x: i * 9, y: (i % 12) * 60 }));
  const falls = spots.map((spot, i) => fallOf(spot.x, spot.y, i, height + 60, height));

  it("staggers the letters and lets every one leave the bottom of the screen", () => {
    expect(new Set(falls.map((fall) => Math.round(fall.delay))).size).toBeGreaterThan(20);
    const done = emptyAtMs(height) - GREEN_FALL_AT_MS;
    for (const fall of falls) expect(fallAt(fall, done).y).toBeGreaterThanOrEqual(height);
  });

  it("only ever moves down, and stays put until its turn", () => {
    for (const fall of falls) {
      expect(fallAt(fall, 0).y).toBe(Math.round(fall.y / SNAP) * SNAP);
      let last = -Infinity;
      for (let t = 0; t <= 2400; t += 50) {
        const at = fallAt(fall, t);
        expect(at.y).toBeGreaterThanOrEqual(last);
        last = at.y;
      }
    }
  });

  it("keeps every position on the pixel grid so it stays crisp", () => {
    const fall = fallOf(103, 41, 5, 960, 900);
    for (let t = 0; t < 2000; t += 37) {
      const at = fallAt(fall, t);
      expect(at.x % SNAP).toBe(0);
      expect(at.y % SNAP).toBe(0);
    }
  });
});

describe("goodbye: wiring", () => {
  const terminal = src("./Terminal.tsx");
  const css = src("../app/globals.css");
  const goodbye = src("./Goodbye.tsx");

  it("ends the terminal after a successful signup instead of opening the chat", () => {
    const onSignup = terminal.slice(terminal.indexOf("async function onSignup"), terminal.indexOf("async function onSend"));
    expect(onSignup).toContain('setStage("bye")');
    expect(onSignup).not.toContain('setStage("chat")');
    expect(onSignup).not.toMatch(/Good\. Now we can talk|Confirm the email and the line opens/);
    expect(terminal).toMatch(/stage === "bye" && <Goodbye still=\{still\} onDone=\{leave\}/);
    expect(terminal).not.toMatch(/gmail|mail\.google|mailto:/i);
  });

  it("keeps the honeypot, the API call and the shard", () => {
    expect(terminal).toContain("signup(email, lists, honeypot)");
    expect(terminal).toContain("addShard(1)");
  });

  it("can be skipped by key, tap or button, and respects reduced motion", () => {
    expect(goodbye).toContain('addEventListener("keydown"');
    expect(goodbye).toContain("onPointerDown");
    expect(goodbye).toContain("Enter the room");
    expect(goodbye).toMatch(/if \(still\) \{\s*timers\.push\(window\.setTimeout\(finish, STILL_MS\)\)/);
    expect(goodbye).toContain("useState(still ? MESSAGE_LENGTH : 0)");
    expect(terminal).toContain("is-bye-still");
    expect(css).toMatch(/\.term-crt\.is-bye-still \.term-head/);
  });

  it("lets the gray letters fall first and the bright key words after a beat", () => {
    expect(goodbye).toContain('parent.closest(".term-key")');
    expect(goodbye).toContain("glyph.key ? GREEN_FALL_AT_MS : 0");
    expect(goodbye).not.toMatch(/assignGlyphs|gather|reassembl/i);
  });

  it("types the message from an empty screen with a caret, and keeps it uncluttered", () => {
    expect(goodbye).toContain("typedLines(typed)");
    expect(goodbye).toContain("bye-caret");
    expect(css).toMatch(/\.bye-rest \{\s*visibility: hidden/);
  });

  it("glitches, then hides the text so the canvas letters take over", () => {
    expect(css).toMatch(/\.term-crt\.is-bye \.term-head[\s\S]*?animation: term-glitch 900ms steps\(1\) both, term-bye-hide 1ms steps\(1\) 400ms forwards/);
  });
});

describe("arriving already subscribed", () => {
  const base = { seenIntro: false, signedUp: false, access: null as string | null };

  it("shows the signup screen only to a first-time visitor", () => {
    expect(skipsIntro(base)).toBe(false);
  });

  it("skips it for anyone who has seen it, subscribed here, or holds an access token", () => {
    expect(skipsIntro({ ...base, seenIntro: true })).toBe(true);
    expect(skipsIntro({ ...base, signedUp: true })).toBe(true);
    expect(skipsIntro({ ...base, access: "token" })).toBe(true);
  });

  it("starts in the room for them, and waits for a #rw= link before choosing for a first visit", () => {
    const game = src("./Game.tsx");
    expect(game).toMatch(/if \(skipsIntro\(current\)\) \{[\s\S]*?setPhase\("room"\)/);
    expect(game).toMatch(/else void redeemed\.then\(\(\) => \(frame = requestAnimationFrame\(start\)\)\)/);
    expect(game).toContain('takeFragmentParam(window.location, window.history, "rw")');
  });
});
