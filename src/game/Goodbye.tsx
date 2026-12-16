"use client";

import { useEffect, useRef, useState } from "react";
import { sound } from "@/game/sound";
import {
  GLITCH_LEAD_MS,
  GOODBYE_LINES,
  GOODBYE_TEXT,
  GREEN_LAG_MS,
  MESSAGE_LENGTH,
  RAIN_GLITCH_MS,
  rainAt,
  rainChar,
  rainOf,
  snap,
  STILL_MS,
  TRAIL,
  TRAIL_GAP,
  trailAlpha,
  unit,
  totalMs,
  typedCount,
  typedLines,
  typeStartMs,
} from "@/game/goodbye";

type Glyph = { ch: string; x: number; y: number; font: string; color: string; key: boolean };

const luminance = (color: string) => {
  const match = color.match(/\d+(\.\d+)?/g);
  if (!match) return 1;
  const [r = 0, g = 0, b = 0] = match.map(Number);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};

/** Every visible letter in the terminal: where it is on screen, its font and colour, and whether it is one of the bright key words. */
function snapshot(root: HTMLElement, ctx: CanvasRenderingContext2D): Glyph[] {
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
    const key = Boolean(parent.closest(".term-key"));
    const upper = style.textTransform === "uppercase";
    // Dark label text (the Subscribe button) would vanish on the dark screen, so it falls as green.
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
      glyphs.push({ ch, x: rect.left, y: rect.top + ascent, font, color, key });
    }
  }
  return glyphs;
}

/**
 * The goodbye: the screen glitches, then every letter slides down as digital rain with a fading,
 * flickering trail (gray first, the bright green right after at the same speed), and from the
 * empty screen the Mothership types a short message. Any key, a tap or the button skips it. With
 * reduced motion the screen simply clears and shows the message.
 */
export function Goodbye({ still, onDone }: { still: boolean; onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(onDone);
  const finished = useRef(false);
  const [typed, setTyped] = useState(still ? MESSAGE_LENGTH : 0);

  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const finish = () => {
      if (finished.current) return;
      finished.current = true;
      doneRef.current();
    };
    const timers: number[] = [];
    let frame = 0;
    const armed = performance.now() + 250;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || performance.now() < armed || ["Shift", "Control", "Alt", "Meta"].includes(event.key)) return;
      finish();
    };
    window.addEventListener("keydown", onKey);

    const canvas = canvasRef.current;
    const root = document.querySelector<HTMLElement>(".term-crt");
    const ctx = canvas?.getContext("2d");
    if (still) {
      timers.push(window.setTimeout(finish, STILL_MS));
    } else if (canvas && root && ctx) {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const glyphs = snapshot(root, ctx);
      const rains = glyphs.map((glyph, index) => rainOf(glyph.x, glyph.y, index));
      const typeAt = typeStartMs(height);
      const begin = performance.now() + GLITCH_LEAD_MS;
      let last = 0;
      let fell = 0;
      sound.play("glitch");
      const loop = () => {
        const t = performance.now() - begin;
        ctx.clearRect(0, 0, width, height);
        if (t >= 0) {
          ctx.textBaseline = "alphabetic";
          // The letters glitch where they stand: bands of the screen slip sideways for a few frames.
          const tick = Math.floor(t / 60);
          glyphs.forEach((glyph, index) => {
            const rain = rains[index];
            if (!rain) return;
            const lag = glyph.key ? GREEN_LAG_MS : 0;
            const at = rainAt(rain, t, lag);
            if (at.y - TRAIL * TRAIL_GAP >= height + 8) return;
            ctx.font = glyph.font;
            let x = at.x;
            if (t < RAIN_GLITCH_MS) {
              const band = Math.floor(rain.y / 18);
              if (unit(band * 7 + tick * 13) > 0.72) x = snap(x + (unit(band + tick * 5) - 0.5) * 28);
            }
            if (at.moving) {
              // The trail: fading, flickering characters in the letter's colour, behind it in its column.
              ctx.fillStyle = glyph.color;
              for (let k = 1; k <= TRAIL; k += 1) {
                const ty = at.y - k * TRAIL_GAP;
                if (ty < rain.y - TRAIL_GAP * 2 || ty > height + 8) continue;
                ctx.globalAlpha = trailAlpha(k);
                ctx.fillText(rainChar(rain.seed, k, t), x, ty);
              }
              ctx.globalAlpha = 1;
            }
            // The head: the letter itself, which starts to flicker into rain once it is sliding.
            const flicker = at.moving && t - rain.delay - lag > 220 && unit(rain.seed * 3 + Math.floor(t / 90)) > 0.55;
            ctx.fillStyle = at.moving ? (glyph.key ? "#d8ffe4" : "#e6ece8") : glyph.color;
            if (at.y < height + 8) ctx.fillText(flicker ? rainChar(rain.seed, 0, t) : glyph.ch, x, at.y);
          });
          // A low digital slide as each group lets go: the gray letters, then the green ones.
          const groups = t >= RAIN_GLITCH_MS + GREEN_LAG_MS ? 2 : t >= RAIN_GLITCH_MS ? 1 : 0;
          if (groups > fell) {
            fell = groups;
            sound.play("fall", { pitch: groups === 2 ? 0.84 : 1 });
          }
          const count = typedCount(t, typeAt);
          if (count !== last) {
            last = count;
            setTyped(count);
            sound.play("type");
          }
        }
        if (last < MESSAGE_LENGTH) frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);
      timers.push(window.setTimeout(finish, GLITCH_LEAD_MS + totalMs(height)));
    } else {
      timers.push(window.setTimeout(finish, STILL_MS));
    }
    return () => {
      cancelAnimationFrame(frame);
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener("keydown", onKey);
    };
  }, [still]);

  const lines = typedLines(typed);
  const active = lines.findIndex((line, i) => line.length < (GOODBYE_LINES[i]?.length ?? 0));
  return (
    <div className="bye" onPointerDown={() => doneRef.current()}>
      <canvas ref={canvasRef} className="bye-canvas" aria-hidden="true" />
      <div className="bye-type" aria-hidden="true">
        {GOODBYE_LINES.map((line, i) => (
          <p key={line} className="bye-line">
            <span>{lines[i]}</span>
            {i === (active < 0 ? GOODBYE_LINES.length - 1 : active) && typed > 0 && <i className="bye-caret" />}
            <span className="bye-rest">{line.slice(lines[i]?.length ?? 0)}</span>
          </p>
        ))}
      </div>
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
