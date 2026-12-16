import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WELCOME } from "@/lib/mothership/welcome";
import { skipsIntro } from "@/game/arrival";
import {
  assignGlyphs,
  fallAt,
  fallOf,
  GATHER_AT_MS,
  GOODBYE_LINES,
  GOODBYE_TEXT,
  gatherProgress,
  HOLD_MS,
  lerpSnap,
  pileRests,
  SNAP,
  STILL_MS,
  TOTAL_MS,
  wrapLines,
} from "@/game/goodbye";

const src = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const pool = (text: string) => [...text].map((ch, i) => ({ ch, x: i * 10, y: 5 }));

describe("goodbye: the message", () => {
  it("is short and says what happens next", () => {
    expect(GOODBYE_TEXT).toContain("TRANSMISSION RECEIVED.");
    expect(GOODBYE_LINES.join(" ")).toMatch(/emails/);
    expect(GOODBYE_LINES.join(" ")).toMatch(/Confirm the link in your inbox/);
    expect(GOODBYE_LINES.join(" ")).toMatch(/Come back later/);
    expect(GOODBYE_TEXT.length).toBeLessThan(140);
  });

  it("wraps to the width without losing a word", () => {
    const measure = (text: string) => text.length * 10;
    const lines = wrapLines(GOODBYE_LINES, 200, measure);
    expect(lines.every((line) => measure(line) <= 200 || !line.includes(" "))).toBe(true);
    expect(lines.join(" ")).toBe(GOODBYE_LINES.join(" "));
    expect(wrapLines(GOODBYE_LINES, 9999, measure)).toEqual([...GOODBYE_LINES]);
  });

  it("holds for about 2.5 to 3 seconds once assembled", () => {
    expect(HOLD_MS).toBeGreaterThanOrEqual(2500);
    expect(HOLD_MS).toBeLessThanOrEqual(3000);
    expect(TOTAL_MS).toBeGreaterThan(GATHER_AT_MS + HOLD_MS);
    expect(STILL_MS).toBeLessThanOrEqual(3000);
  });
});

describe("goodbye: fallen letters become the message", () => {
  it("reuses a fallen letter for every letter it has, and marks the rest as fresh", () => {
    const fallen = pool(`${WELCOME.join(" ")} SUBSCRIBE TO OUR FREE EMAIL NEWSLETTERS Pick your newsletters. Tick one or both: Your email> Free. Each newsletter sends you a confirmation email first.`.replace(/ /g, ""));
    const targets = [...GOODBYE_TEXT].filter((ch) => ch.trim()).map((ch, i) => ({ ch, x: i, y: 0 }));
    const plan = assignGlyphs(fallen, targets);
    expect(plan.pairs.length + plan.fresh.length).toBe(targets.length);
    for (const [from, to] of plan.pairs) expect(fallen[from]?.ch).toBe(targets[to]?.ch);
    // Each fallen letter is used at most once.
    expect(new Set(plan.pairs.map(([from]) => from)).size).toBe(plan.pairs.length);
    expect(plan.spare.length + plan.pairs.length).toBe(fallen.length);
    // A letter is only fresh when the fallen pile had none left of that character.
    for (const ch of new Set(targets.map((target) => target.ch))) {
      const wanted = targets.filter((target) => target.ch === ch).length;
      const have = fallen.filter((glyph) => glyph.ch === ch).length;
      expect(plan.pairs.filter(([from]) => fallen[from]?.ch === ch).length).toBe(Math.min(wanted, have));
    }
    expect(plan.pairs.length).toBeGreaterThan(plan.fresh.length);
  });

  it("takes the nearest matching letter first", () => {
    const plan = assignGlyphs([{ ch: "a", x: 0, y: 0 }, { ch: "a", x: 100, y: 0 }], [{ ch: "a", x: 90, y: 0 }]);
    expect(plan.pairs).toEqual([[1, 0]]);
    expect(plan.spare).toEqual([0]);
  });

  it("drops each letter to the floor with a stagger and never through it", () => {
    const floor = 800;
    const spots = Array.from({ length: 60 }, (_, i) => ({ x: i * 9, y: (i % 12) * 50 }));
    const rests = pileRests(spots, floor);
    const falls = spots.map((spot, i) => fallOf(spot.x, spot.y, i, rests[i] ?? floor, floor));
    expect(new Set(falls.map((fall) => Math.round(fall.delay))).size).toBeGreaterThan(20);
    for (const fall of falls) {
      let last = fallAt(fall, 0).y;
      for (let t = 0; t <= 2400; t += 50) {
        const at = fallAt(fall, t);
        expect(at.y).toBeLessThanOrEqual(floor);
        expect(at.y).toBeGreaterThanOrEqual(last);
        last = at.y;
      }
      expect(fallAt(fall, 10_000).y).toBeGreaterThan(floor - 130);
    }
  });

  it("piles letters up on the floor instead of one line, lower letters at the bottom", () => {
    const rests = pileRests([{ x: 100, y: 10 }, { x: 101, y: 300 }, { x: 99, y: 150 }, { x: 400, y: 5 }], 800);
    expect(rests[1]).toBe(800);
    expect(rests[2]).toBeLessThan(800);
    expect(rests[0]).toBeLessThan(rests[2] ?? 0);
    expect(rests[3]).toBe(800);
  });

  it("keeps every position on the pixel grid so it stays crisp", () => {
    const fall = fallOf(103, 41, 5, 700);
    for (let t = 0; t < 2000; t += 37) {
      const at = fallAt(fall, t);
      expect(at.x % SNAP).toBe(0);
      expect(at.y % SNAP).toBe(0);
    }
    const mid = lerpSnap({ x: 3, y: 9 }, { x: 101, y: 33 }, 0.37);
    expect(mid.x % SNAP).toBe(0);
    expect(mid.y % SNAP).toBe(0);
    expect(lerpSnap({ x: 0, y: 0 }, { x: 100, y: 40 }, 1)).toEqual({ x: 100, y: 40 });
  });

  it("gathers after the fall and finishes before the hold", () => {
    expect(gatherProgress(3, GATHER_AT_MS - 1)).toBe(0);
    expect(gatherProgress(3, TOTAL_MS - HOLD_MS)).toBe(1);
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
    expect(goodbye).toMatch(/if \(still\) \{\s*draw\(TOTAL_MS\)/);
    expect(terminal).toContain("is-bye-still");
    expect(css).toMatch(/\.term-crt\.is-bye-still \.term-head/);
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
