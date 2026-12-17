import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WELCOME } from "@/lib/mothership/welcome";
import { GLITCH_MS, GREEN_HOLD_MS, shownSegments, splitKeys, TERM_KEYS } from "@/game/termHighlight";

const src = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const keysOf = (text: string) => splitKeys(text).filter((s) => s.key).map((s) => s.text);

describe("terminal entrance: what stays bright", () => {
  it("keeps nothing bright in the greeting; the form's heading and both newsletter names stay bright", () => {
    expect(WELCOME.flatMap(keysOf)).toEqual([]);
    const terminal = src("./Terminal.tsx");
    expect(terminal).toMatch(/<strong className="term-key">\s*<Typed text=\{list\.name\}/);
    expect(terminal).toMatch(/<strong className="term-key term-headline">\s*<Typed text=\{HEADLINE\}/);
    expect(terminal).toContain('const HEADLINE = "Subscribe to our free email newsletters"');
  });

  it("splits a line without losing or reordering any text", () => {
    for (const line of WELCOME) expect(splitKeys(line).map((s) => s.text).join("")).toBe(line);
  });

  it("only marks the key phrases, nothing else", () => {
    for (const line of WELCOME) {
      for (const key of keysOf(line)) expect(TERM_KEYS.map((k) => k.toLowerCase())).toContain(key.toLowerCase());
    }
    expect(splitKeys("Hello, small Earth developer.")).toEqual([{ text: "Hello, small Earth developer.", key: false }]);
  });

  it("highlights a phrase while it is still being typed", () => {
    const line = "Read The Agentic Rewind now";
    expect(shownSegments(line, 9)).toEqual([
      { text: "Read ", key: false },
      { text: "The ", key: true },
    ]);
    expect(shownSegments(line, 0)).toEqual([]);
    expect(shownSegments(line, line.length).map((s) => s.text).join("")).toBe(line);
  });

  it("keeps the glitch short", () => {
    expect(GLITCH_MS).toBeLessThanOrEqual(1200);
    expect(GREEN_HOLD_MS + GLITCH_MS).toBeLessThanOrEqual(1600);
  });
});

describe("terminal entrance: wiring", () => {
  const terminal = src("./Terminal.tsx");
  const css = src("../app/globals.css");

  it("skips the entrance for linked readers and reduced motion", () => {
    expect(terminal).toMatch(/useState<Entrance>\(linked \|\| still \? "settled" : "green"\)/);
  });

  it("settles everything except the key words to gray", () => {
    expect(css).toMatch(/\.term-crt\.is-settled \.term-line[\s\S]*?color: var\(--term-gray\)/);
    expect(css).toMatch(/\.term-crt\.is-settled \.term-key \{[\s\S]*?color: #8dffab/);
  });

  it("labels the options as newsletters to pick, with the whole row as the control", () => {
    expect(terminal).toContain("Subscribe to our free email newsletters");
    expect(terminal).toContain("Pick your newsletters");
    expect(terminal).toMatch(/<label key=\{list\.id\} className=\{`term-check/);
    // A real, styled checkbox (no bracket art), with a short glitch each time it is ticked.
    expect(terminal).toMatch(/<input type="checkbox" className=\{`term-tick\$\{boxClass\(/);
    expect(terminal).not.toContain("term-box");
    expect(css).toMatch(/\.term-tick:checked \{[\s\S]*?animation: term-tick-in/);
    expect(css).toMatch(/\.term-tick \{[\s\S]*?appearance: none;[\s\S]*?border: 2px solid var\(--g1\);/);
  });

  it("makes Subscribe a full-width, heavy pixel button", () => {
    expect(terminal).toMatch(/className=\{`term-send term-subscribe\$\{boxClass\([\s\S]*?type="submit"/);
    expect(css).toMatch(/\.term-send\.term-subscribe \{[\s\S]*?width: 100%;[\s\S]*?font-family: var\(--pixel\);[\s\S]*?font-weight: 700;/);
  });

  it("makes the email field an obvious box, focused only on fine pointers", () => {
    expect(terminal).toContain('placeholder="your@email.com"');
    expect(terminal).toMatch(/focusIfFinePointer\(emailRef\.current\)/);
    expect(terminal).toContain('matchMedia("(pointer: fine)")');
    expect(css).toMatch(/\.term-email input \{[\s\S]*?border: 2px solid/);
  });

  it("keeps the honeypot and the signup call", () => {
    expect(terminal).toContain('name="hp_field"');
    expect(terminal).toMatch(/signup\(/);
  });

  it("turns the glitch off for reduced motion", () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.term-crt\.is-glitch \.term-log/);
  });
});
