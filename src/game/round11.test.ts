import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { skipsIntro } from "@/game/arrival";
import {
  BLACK_MS,
  CHAR_MS,
  COLLAPSE_MS,
  GLITCH_MS,
  GOODBYE_LINES,
  GOODBYE_TEXT,
  HOLD_MS,
  MESSAGE_LENGTH,
  POWER_ON_AT_MS,
  POWER_ON_MS,
  STILL_MS,
  TOTAL_MS,
  typedCount,
  typedLines,
  TYPE_START_MS,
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
  it("glitches, shuts down, sits in black, powers on, then types, in that order", () => {
    expect(GLITCH_MS).toBeLessThanOrEqual(500);
    expect(COLLAPSE_MS).toBeGreaterThanOrEqual(500);
    expect(BLACK_MS).toBeGreaterThanOrEqual(300);
    expect(POWER_ON_AT_MS).toBe(GLITCH_MS + COLLAPSE_MS + BLACK_MS);
    expect(TYPE_START_MS).toBe(POWER_ON_AT_MS + POWER_ON_MS);
    expect(TOTAL_MS).toBe(TYPE_START_MS + MESSAGE_LENGTH * CHAR_MS + HOLD_MS);
  });

  it("holds briefly on the message, and is over in a few seconds", () => {
    expect(HOLD_MS).toBeGreaterThanOrEqual(1500);
    expect(HOLD_MS).toBeLessThanOrEqual(2500);
    expect(TOTAL_MS).toBeLessThan(8000);
    expect(STILL_MS).toBeLessThanOrEqual(3000);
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

  it("draws no letters of its own: no canvas text, no rain, no band-slip glitch", () => {
    expect(goodbye).not.toMatch(/fillText|snapshot|rain|Glyph/i);
    expect(goodbye).not.toMatch(/explod|gravity/i);
  });

  it("shuts down like a CRT: a line, a dot, black, then power-on with static and a crackle", () => {
    expect(css).toMatch(/@keyframes crt-off[\s\S]*scale\(1, 0\.01\)[\s\S]*scale\(0\.02, 0\.01\)[\s\S]*scale\(0, 0\)/);
    expect(css).toContain(`.term-crt.is-bye {\n  animation: crt-off ${COLLAPSE_MS}ms`);
    expect(css).toContain(`${COLLAPSE_MS}ms cubic-bezier(0.55, 0, 0.85, 0.3) ${GLITCH_MS}ms both`);
    expect(css).toContain(`animation: bye-glitch ${GLITCH_MS}ms steps(1) both`);
    expect(css).toMatch(/\.bye\.is-on \.bye-type[\s\S]*animation: crt-on 520ms/);
    expect(POWER_ON_MS).toBe(520);
    expect(goodbye).toContain('sound.play("power-down")');
    expect(goodbye).toContain('sound.play("power-up")');
  });

  it("the glitch is clean: it only shifts and flashes the screen, no ghost copies or slices", () => {
    const glitch = css.slice(css.indexOf("@keyframes bye-glitch"), css.indexOf("@keyframes crt-off"));
    expect(glitch).not.toMatch(/text-shadow|clip-path/);
  });

  it("reduced motion: a plain fade, no collapse", () => {
    expect(css).toMatch(/\.term-crt\.is-bye-still \.term-head[\s\S]*?animation: bye-fade-out 400ms/);
    expect(css).toContain(".bye.is-still .bye-type");
  });

  it("types the message from an empty screen with a caret, and keeps it uncluttered", () => {
    expect(goodbye).toContain("typedLines(typed)");
    expect(goodbye).toContain("bye-caret");
    expect(css).toMatch(/\.bye-rest \{\s*visibility: hidden/);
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
