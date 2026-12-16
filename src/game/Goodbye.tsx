"use client";

import { useEffect, useRef, useState } from "react";
import { sound } from "@/game/sound";
import {
  GLITCH_MS,
  GOODBYE_LINES,
  GOODBYE_TEXT,
  MESSAGE_LENGTH,
  POWER_ON_AT_MS,
  POWER_ON_MS,
  STILL_MS,
  TOTAL_MS,
  typedCount,
  typedLines,
  TYPE_START_MS,
} from "@/game/goodbye";

/** Static for the power-on: a tiny canvas of green and gray specks, scaled up with hard pixels. */
function paintStatic(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.clearRect(0, 0, w, h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const r = Math.random();
      if (r < 0.16) {
        ctx.fillStyle = r < 0.05 ? "#d8ffe4" : r < 0.1 ? "#5dff8a" : "#1f8a43";
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

/**
 * The goodbye: a short clean glitch, the screen shuts down like an old CRT (the CSS in globals.css
 * collapses the terminal to a line and a dot), a beat of black, it powers back on with static, and
 * the Mothership types a short message. Any key, a tap or the button skips it. With reduced motion
 * the screen simply fades and shows the message.
 */
export function Goodbye({ still, onDone }: { still: boolean; onDone: () => void }) {
  const staticRef = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(onDone);
  const finished = useRef(false);
  const [typed, setTyped] = useState(still ? MESSAGE_LENGTH : 0);
  // black until the screen powers on, then "on" (the picture opens), then it types
  const [on, setOn] = useState(still);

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
    let noise = 0;
    const armed = performance.now() + 250;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || performance.now() < armed || ["Shift", "Control", "Alt", "Meta"].includes(event.key)) return;
      finish();
    };
    window.addEventListener("keydown", onKey);

    if (still) {
      timers.push(window.setTimeout(finish, STILL_MS));
    } else {
      sound.play("glitch");
      timers.push(window.setTimeout(() => sound.play("power-down"), GLITCH_MS));
      timers.push(
        window.setTimeout(() => {
          sound.play("power-up");
          setOn(true);
          const canvas = staticRef.current;
          const ctx = canvas?.getContext("2d");
          if (canvas && ctx) {
            canvas.width = 128;
            canvas.height = 72;
            noise = window.setInterval(() => paintStatic(ctx, 128, 72), 48);
            timers.push(
              window.setTimeout(() => {
                window.clearInterval(noise);
                ctx.clearRect(0, 0, 128, 72);
              }, POWER_ON_MS),
            );
          }
        }, POWER_ON_AT_MS),
      );
      const begin = performance.now();
      let last = 0;
      const loop = () => {
        const count = typedCount(performance.now() - begin, TYPE_START_MS);
        if (count !== last) {
          last = count;
          setTyped(count);
          sound.play("type");
        }
        if (last < MESSAGE_LENGTH) frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);
      timers.push(window.setTimeout(finish, TOTAL_MS));
    }
    return () => {
      cancelAnimationFrame(frame);
      window.clearInterval(noise);
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener("keydown", onKey);
    };
  }, [still]);

  const lines = typedLines(typed);
  const active = lines.findIndex((line, i) => line.length < (GOODBYE_LINES[i]?.length ?? 0));
  return (
    <div className={`bye${still ? " is-still" : ""}${on ? " is-on" : ""}`} onPointerDown={() => doneRef.current()}>
      <div className="bye-type" aria-hidden="true">
        {GOODBYE_LINES.map((line, i) => (
          <p key={line} className="bye-line">
            <span>{lines[i]}</span>
            {on && i === (active < 0 ? GOODBYE_LINES.length - 1 : active) && <i className="bye-caret" />}
            <span className="bye-rest">{line.slice(lines[i]?.length ?? 0)}</span>
          </p>
        ))}
      </div>
      <canvas ref={staticRef} className="bye-static" aria-hidden="true" />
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

