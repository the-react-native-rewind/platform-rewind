"use client";

import { useEffect, useRef } from "react";
import {
  assignGlyphs,
  fallAt,
  fallOf,
  GATHER_AT_MS,
  GATHER_MS,
  GATHER_STAGGER_MS,
  gatherProgress,
  GLITCH_LEAD_MS,
  GOODBYE_LINES,
  GOODBYE_TEXT,
  GOODBYE_TITLE,
  lerpSnap,
  pileRests,
  snap,
  STILL_MS,
  TOTAL_MS,
  unit,
  wrapLines,
  type Pooled,
  type Target,
} from "@/game/goodbye";

const KEY = "#8dffab";
const FLOOR_GAP = 96;

type Glyph = Pooled & { font: string; color: string };
type Placed = Target & { font: string };

const luminance = (color: string) => {
  const match = color.match(/\d+(\.\d+)?/g);
  if (!match) return 1;
  const [r = 0, g = 0, b = 0] = match.map(Number);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};

/** Every visible letter in the terminal, where it is on screen, in the font and colour it has. */
function snapshot(root: HTMLElement, ctx: CanvasRenderingContext2D): { glyphs: Glyph[]; term: string; pixel: string } {
  const glyphs: Glyph[] = [];
  const log = root.querySelector(".term-log")?.getBoundingClientRect();
  const metrics = new Map<string, number>();
  const styles = new Map<Element, CSSStyleDeclaration>();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.nodeValue ?? "";
    const parent = node.parentElement;
    if (!parent || !text.trim() || parent.closest(".term-hp, .sr-only, .bye, script, style")) continue;
    let style = styles.get(parent);
    if (!style) {
      style = getComputedStyle(parent);
      styles.set(parent, style);
    }
    if (style.visibility === "hidden" || style.display === "none") continue;
    const size = parseFloat(style.fontSize);
    const font = `${style.fontWeight} ${size}px ${style.fontFamily}`;
    let ascent = metrics.get(font);
    if (ascent === undefined) {
      ctx.font = font;
      ascent = ctx.measureText("Mg").fontBoundingBoxAscent;
      metrics.set(font, ascent);
    }
    const inLog = Boolean(parent.closest(".term-log"));
    const upper = style.textTransform === "uppercase";
    const color = luminance(style.color) < 0.3 ? "#5dff8a" : style.color;
    for (let i = 0; i < text.length; i += 1) {
      const raw = text[i] ?? "";
      if (!raw.trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getBoundingClientRect();
      if (rect.width === 0 || rect.right < 0 || rect.left > window.innerWidth || rect.bottom < 0 || rect.top > window.innerHeight) continue;
      if (inLog && log && (rect.bottom > log.bottom + 2 || rect.top < log.top - 2)) continue;
      const ch = upper && raw.toUpperCase().length === 1 ? raw.toUpperCase() : raw;
      glyphs.push({ ch, x: rect.left, y: rect.top + ascent, font, color });
    }
  }
  const crt = getComputedStyle(root);
  const send = root.querySelector(".term-subscribe");
  return { glyphs, term: crt.fontFamily, pixel: send ? getComputedStyle(send).fontFamily : crt.fontFamily };
}

/** The message, centred, in lines that fit the screen. Returns one target per letter. */
function layout(ctx: CanvasRenderingContext2D, width: number, height: number, term: string, pixel: string): Placed[] {
  const maxW = Math.min(width - 32, 840);
  let titleSize = 36;
  const titleFont = () => `700 ${titleSize}px ${pixel}`;
  ctx.font = titleFont();
  while (titleSize > 14 && ctx.measureText(GOODBYE_TITLE).width > maxW) {
    titleSize -= 2;
    ctx.font = titleFont();
  }
  const bodySize = Math.round(Math.min(36, Math.max(24, width / 15)));
  const bodyFont = `400 ${bodySize}px ${term}`;
  ctx.font = bodyFont;
  const body = wrapLines(GOODBYE_LINES, maxW, (text) => ctx.measureText(text).width);
  const lineH = Math.round(bodySize * 1.3);
  const gap = Math.round(titleSize * 0.9);
  const total = titleSize + gap + lineH * body.length;
  let top = Math.max(24, Math.round((height - FLOOR_GAP / 2 - total) / 2.2));
  const out: Placed[] = [];
  const put = (line: string, font: string, baseline: number) => {
    ctx.font = font;
    // Letters are drawn one by one, so lay them out by their own widths (no ligatures or pair kerning).
    const widths = [...line].map((ch) => ctx.measureText(ch).width);
    const start = Math.round((width - widths.reduce((sum, w) => sum + w, 0)) / 2);
    let x = start;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i] ?? "";
      if (ch.trim()) out.push({ ch, x, y: baseline, font });
      x += widths[i] ?? 0;
    }
  };
  put(GOODBYE_TITLE, titleFont(), top + titleSize);
  top += titleSize + gap;
  body.forEach((line, index) => put(line, bodyFont, top + bodySize + index * lineH));
  return out;
}

/**
 * The goodbye: the screen glitches, every letter on it falls, and the fallen letters gather into
 * a short message. Any key, a tap or the button skips it. With reduced motion there is no fall.
 */
export function Goodbye({ still, onDone }: { still: boolean; onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(onDone);
  const finished = useRef(false);

  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = document.querySelector<HTMLElement>(".term-crt");
    const ctx = canvas?.getContext("2d");
    if (!canvas || !root || !ctx) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const { glyphs, term, pixel } = snapshot(root, ctx);
    const targets = layout(ctx, width, height, term, pixel);
    const floor = height - FLOOR_GAP;
    const rests = pileRests(glyphs, floor);
    const falls = glyphs.map((glyph, index) => fallOf(glyph.x, glyph.y, index, rests[index] ?? floor, floor));
    const plan = assignGlyphs(glyphs, targets);
    const toTarget = new Map(plan.pairs);
    const spare = new Set(plan.spare);

    const finish = () => {
      if (finished.current) return;
      finished.current = true;
      doneRef.current();
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      ctx.textBaseline = "alphabetic";
      const put = (font: string, color: string, alpha: number, ch: string, x: number, y: number) => {
        ctx.globalAlpha = alpha;
        ctx.font = font;
        ctx.fillStyle = color;
        ctx.fillText(ch, x, y);
      };
      glyphs.forEach((glyph, index) => {
        const fall = falls[index];
        if (!fall) return;
        const rest = fallAt(fall, Number.MAX_SAFE_INTEGER);
        const target = toTarget.get(index);
        const place = target === undefined ? undefined : targets[target];
        if (place) {
          const p = gatherProgress(index, t);
          if (p > 0) {
            const at = lerpSnap(rest, place, p);
            const arrived = p >= 0.5;
            put(arrived ? place.font : glyph.font, KEY, 1, place.ch, at.x, at.y);
            return;
          }
        }
        const at = fallAt(fall, t);
        let alpha = 1;
        if (spare.has(index)) alpha = Math.max(0, 1 - Math.max(0, t - GATHER_AT_MS) / 520);
        put(glyph.font, glyph.color, Math.round(alpha * 4) / 4, glyph.ch, at.x, at.y);
      });
      plan.fresh.forEach((index) => {
        const place = targets[index];
        if (!place) return;
        const start = GATHER_AT_MS + 260 + unit(index * 17 + 3) * GATHER_STAGGER_MS;
        const alpha = Math.round(Math.min(1, Math.max(0, (t - start) / GATHER_MS)) * 4) / 4;
        if (alpha > 0) put(place.font, KEY, alpha, place.ch, snap(place.x), snap(place.y));
      });
      ctx.globalAlpha = 1;
    };

    const settled = GATHER_AT_MS + GATHER_STAGGER_MS + GATHER_MS + 700;
    const timers: number[] = [];
    let frame = 0;
    if (still) {
      draw(TOTAL_MS);
      timers.push(window.setTimeout(finish, STILL_MS));
    } else {
      const begin = performance.now() + GLITCH_LEAD_MS;
      const loop = () => {
        const t = performance.now() - begin;
        if (t < 0) ctx.clearRect(0, 0, width, height);
        else draw(Math.min(t, settled));
        if (t < settled) frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);
      timers.push(window.setTimeout(finish, GLITCH_LEAD_MS + TOTAL_MS));
    }

    const armed = performance.now() + 250;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || performance.now() < armed || ["Shift", "Control", "Alt", "Meta"].includes(event.key)) return;
      finish();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener("keydown", onKey);
    };
  }, [still]);

  return (
    <div className="bye" onPointerDown={() => doneRef.current()}>
      <canvas ref={canvasRef} className="bye-canvas" aria-hidden="true" />
      <p className="sr-only" role="status">
        {GOODBYE_TEXT}
      </p>
      <button
        type="button"
        className="bye-skip"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={() => {
          if (finished.current) return;
          finished.current = true;
          doneRef.current();
        }}
        autoFocus
      >
        Enter the room <kbd>any key</kbd>
      </button>
    </div>
  );
}
