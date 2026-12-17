import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WELCOME } from "@/lib/mothership/welcome";
import { splitKeys } from "@/game/termHighlight";
import { ALL, boxClass, FORM_CHARS_PER_TICK, FORM_TICK_MS, revealedOf, revealPlan } from "@/game/reveal";
import { FORM_REVEAL } from "@/game/Terminal";
import { wantsIntroReplay } from "@/game/arrival";
import { HOLD_MS, TOTAL_MS, TYPED_MS } from "@/game/goodbye";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const terminal = read("./Terminal.tsx");
const goodbye = read("./Goodbye.tsx");
const css = read("../app/globals.css");

describe("round 17: the greeting", () => {
  it("is a short, fun hello from the Mothership with nothing green in it", () => {
    expect(WELCOME.join(" ")).toMatch(/This is the Mothership/);
    expect(WELCOME.join(" ")).toMatch(/Earthling/);
    expect(WELCOME.join(" ")).not.toMatch(/newsletter signup/i);
    for (const line of WELCOME) expect(splitKeys(line).some((s) => s.key)).toBe(false);
  });
});

describe("round 17: the form types itself in after the greeting", () => {
  it("plans every piece one after another, with no gaps or overlaps", () => {
    const plan = revealPlan([
      { key: "a", length: 4 },
      { key: "b", length: 3 },
    ]);
    expect(plan).toEqual({ at: { a: 0, b: 4 }, total: 7 });
    expect(revealedOf(3, 4, 5)).toBe(1);
    expect(revealedOf(3, 4, 2)).toBe(0);
    expect(revealedOf(3, 4, 99)).toBe(3);
    expect(boxClass(4, 4)).toBe(" is-unrevealed");
    expect(boxClass(4, 5)).toBe("");
  });

  it("types the heading first and the supporters' logos last, quickly (under 3 s)", () => {
    const at = FORM_REVEAL.at;
    expect(at.headline).toBe(0);
    expect(at.pick).toBeGreaterThan(0);
    expect(at.subscribe).toBeGreaterThan(at.field ?? 0);
    expect(at.supporters).toBeGreaterThan(at.fine ?? 0);
    const ms = (FORM_REVEAL.total / FORM_CHARS_PER_TICK) * FORM_TICK_MS;
    expect(ms).toBeGreaterThan(1000);
    expect(ms).toBeLessThan(3000);
  });

  it("renders the form while the greeting types (hidden, keeping its space) instead of popping it in", () => {
    expect(terminal).not.toContain("(!typing || sendingOrBye)");
    expect(terminal).toMatch(/useState\(\(\) => \(linked \|\| still \? ALL : 0\)\)/);
    expect(css).toMatch(/\.term-unrevealed,\s*\.is-unrevealed \{\s*visibility: hidden;/);
  });

  it("only completes everything at once on a deliberate skip, and waits for the form before the glitch and the caret", () => {
    expect(terminal).toMatch(/const finishTyping = \(\) => \{[\s\S]*?setFormShown\(ALL\);/);
    expect(terminal).toMatch(/onClick=\{revealing \? finishTyping : undefined\}/);
    expect(terminal).toMatch(/if \(entrance === "settled" \|\| typing \|\| revealing\) return;/);
    expect(terminal).toMatch(/if \(stage === "signup" && !typing && !revealing\) focusIfFinePointer\(emailRef\.current\)/);
    expect(ALL).toBeGreaterThan(FORM_REVEAL.total);
  });
});

describe("round 17: the Subscribe button", () => {
  it("never turns white on hover: a brighter green with a pixel inset, and it sinks when pressed", () => {
    const hover = css.match(/\.term-send\.term-subscribe:hover:not\(:disabled\),[^{]*\{([^}]*)\}/)?.[1] ?? "";
    expect(hover).toMatch(/background: #8dffab/);
    expect(hover).toMatch(/inset/);
    expect(hover).not.toMatch(/cream|#fff/i);
    expect(css).toMatch(/\.term-send\.term-subscribe:active:not\(:disabled\) \{[^}]*transform: translate\(2px, 2px\)/);
  });
});

describe("round 17: the goodbye", () => {
  it("types where the signup was: the message is laid over the terminal's own screen and centred in it", () => {
    expect(goodbye).toMatch(/const area = source\.getBoundingClientRect\(\)/);
    expect(goodbye).toMatch(/<div ref=\{cardRef\} className="bye-card">/);
    expect(css).toMatch(/\.bye-card \{[^}]*place-content: center;/);
  });

  it("holds at least 12 s, and does not close on its own once the reader points at or tabs to a button", () => {
    expect(HOLD_MS).toBeGreaterThanOrEqual(12000);
    expect(TOTAL_MS - TYPED_MS).toBe(HOLD_MS);
    expect(goodbye).toMatch(/onPointerEnter=\{ready \? engage : undefined\}/);
    expect(goodbye).toMatch(/!engaged\.current && end\(\), TOTAL_MS/);
    expect(goodbye).toMatch(/if \(event\.key === "Escape"\) return end\(\);/);
  });
});

describe("round 17: replaying the intro for testing", () => {
  it("replays on ?intro=1 or #intro, and nothing else", () => {
    expect(wantsIntroReplay({ search: "?intro=1", hash: "" })).toBe(true);
    expect(wantsIntroReplay({ search: "?a=b&intro=1", hash: "" })).toBe(true);
    expect(wantsIntroReplay({ search: "", hash: "#intro" })).toBe(true);
    expect(wantsIntroReplay({ search: "", hash: "" })).toBe(false);
    expect(wantsIntroReplay({ search: "?intro=0", hash: "#rw=abc" })).toBe(false);
  });

  it("does not touch the save, and shows the signup (not the linked chat) until the terminal is left", () => {
    const game = read("./Game.tsx");
    expect(game).toMatch(/if \(skipsIntro\(current\) && !again\)/);
    expect(game).toContain("linked={linked && !replay}");
  });
});
