import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { skipsIntro } from "@/game/arrival";
import {
  CHAR_MS,
  emptyAtMs,
  GOODBYE_LINES,
  GOODBYE_TEXT,
  GREEN_LAG_MS,
  HOLD_MS,
  LAST_START_MS,
  MESSAGE_LENGTH,
  RAIN_GLITCH_MS,
  RAIN_SPEED,
  rainAt,
  rainChar,
  rainOf,
  RAIN_CHARS,
  SNAP,
  TRAIL,
  trailAlpha,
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
  it("glitches first, starts the green right behind the gray, then empties the screen, then types", () => {
    expect(RAIN_GLITCH_MS).toBeGreaterThanOrEqual(250);
    // the green letters follow the gray ones without a gap where only they are left on screen
    expect(GREEN_LAG_MS).toBeGreaterThan(0);
    expect(GREEN_LAG_MS).toBeLessThanOrEqual(600);
    for (const height of [844, 900, 1366]) {
      expect(emptyAtMs(height)).toBeGreaterThan(LAST_START_MS);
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

describe("goodbye: the digital rain", () => {
  const height = 900;
  const spots = Array.from({ length: 80 }, (_, i) => ({ x: i * 9, y: (i % 12) * 60 }));
  const rains = spots.map((spot, i) => rainOf(spot.x, spot.y, i));

  it("starts column by column, after the glitch, and every letter and trail leaves the screen", () => {
    expect(new Set(rains.map((rain) => Math.round(rain.delay))).size).toBeGreaterThan(20);
    for (const rain of rains) {
      expect(rain.delay).toBeGreaterThanOrEqual(RAIN_GLITCH_MS);
      expect(rainAt(rain, emptyAtMs(height), GREEN_LAG_MS).y - TRAIL * 13).toBeGreaterThanOrEqual(height);
    }
  });

  it("slides at one constant speed, with no gravity, the same for gray and green", () => {
    const rain = rainOf(100, 40, 3);
    for (const lag of [0, GREEN_LAG_MS]) {
      const a = rainAt(rain, rain.delay + lag + 600, lag).y;
      const b = rainAt(rain, rain.delay + lag + 1100, lag).y;
      const c = rainAt(rain, rain.delay + lag + 1600, lag).y;
      expect(Math.abs(b - a - (c - b))).toBeLessThanOrEqual(SNAP);
      expect(Math.abs(b - a - RAIN_SPEED * 500)).toBeLessThanOrEqual(SNAP);
    }
  });

  it("only ever moves straight down, and stays put until its turn", () => {
    for (const rain of rains) {
      expect(rainAt(rain, 0).y).toBe(Math.round(rain.y / SNAP) * SNAP);
      expect(rainAt(rain, 0).moving).toBe(false);
      let last = -Infinity;
      for (let t = 0; t <= 2400; t += 50) {
        const at = rainAt(rain, t);
        expect(at.x).toBe(Math.round(rain.x / SNAP) * SNAP);
        expect(at.y).toBeGreaterThanOrEqual(last);
        last = at.y;
      }
    }
  });

  it("keeps every position on the pixel grid so it stays crisp", () => {
    const rain = rainOf(103, 41, 5);
    for (let t = 0; t < 2000; t += 37) {
      const at = rainAt(rain, t, GREEN_LAG_MS);
      expect(at.x % SNAP).toBe(0);
      expect(at.y % SNAP).toBe(0);
    }
  });

  it("drags a fading trail of flickering characters", () => {
    for (let k = 1; k < TRAIL; k++) expect(trailAlpha(k + 1)).toBeLessThan(trailAlpha(k));
    const seen = new Set<string>();
    for (let t = 0; t < 3000; t += 110) seen.add(rainChar(7, 2, t));
    expect(seen.size).toBeGreaterThan(4);
    for (const ch of seen) expect(RAIN_CHARS).toContain(ch);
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

  it("rains the gray letters first and the bright key words right after", () => {
    expect(goodbye).toContain('parent.closest(".term-key")');
    expect(goodbye).toContain("glyph.key ? GREEN_LAG_MS : 0");
    expect(goodbye).toContain("rainChar(rain.seed, k, t)");
    expect(goodbye).not.toMatch(/explod|gravity/i);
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
