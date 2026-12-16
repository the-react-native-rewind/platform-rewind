"use client";

import { useEffect, useRef, useState } from "react";
import { C, px, r, rand } from "@/game/art";
import { MOON_CRATERS, MOON_DISC } from "@/game/room";
import { activeFlash, alienFlashes, drawMoonAlien } from "@/game/sim";
import { sound } from "@/game/sound";
import { MOON_ORIGIN, moonPhase, STILL_FLASH, VIEW, WEIRD_AFTER_MS, WEIRD_LINE } from "@/game/telescopeMoon";

/** The Moon through the telescope. After ten seconds of watching it glitches once, and the cadet notices. */
export function TelescopeMoon({ still }: { still: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [weird, setWeird] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const flashes = still ? STILL_FLASH : alienFlashes();
    const eyes: 1 | 2 = Math.random() < 0.5 ? 1 : 2;
    const begin = performance.now();
    let frame = 0;
    let buzzed = false;
    const { x, y } = MOON_ORIGIN;
    const draw = () => {
      const ms = performance.now() - begin;
      const phase = moonPhase(ms, flashes);
      ctx.fillStyle = C.sky;
      ctx.fillRect(0, 0, VIEW, VIEW);
      for (let i = 0; i < 18; i++) {
        const sx = Math.floor(rand(i + 3) * VIEW);
        const sy = Math.floor(rand(i + 71) * VIEW);
        if (still || rand(i + Math.floor(ms / 700) + i) > 0.25) px(ctx, sx, sy, i % 4 === 0 ? C.star : "#7f8bb3");
      }
      for (const m of MOON_DISC) r(ctx, x + m.x, y + m.y, m.w, m.h, C.moon);
      for (const m of MOON_CRATERS) r(ctx, x + m.x, y + m.y, m.w, m.h, C.moonLo);
      if (phase === "glitch") {
        if (!buzzed) {
          buzzed = true;
          sound.play("glitch");
        }
        const i = activeFlash([...flashes], ms - WEIRD_AFTER_MS);
        if (i >= 0) drawMoonAlien(ctx, x, y, i, eyes);
      }
      if (phase === "after") {
        setWeird(true);
        return;
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [still]);

  return (
    <div className="moon-view">
      <canvas ref={canvasRef} width={VIEW} height={VIEW} className="moon-eyepiece" aria-label="The Moon, through the telescope" role="img" />
      <p className={`moon-weird${weird ? " is-on" : ""}`} role="status">
        {weird ? WEIRD_LINE : ""}
      </p>
    </div>
  );
}
