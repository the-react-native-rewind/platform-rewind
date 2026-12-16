"use client";

import { useEffect, useRef, useState } from "react";
import { FIELD_H, FIELD_W, alienBox, bonusBox, createInvaders, playerBox, tickInvaders, type InvaderInput, type InvaderState } from "@/game/invaders";

const BUGS = [
  ["..#..#..", ".######.", "##.##.##", ".######.", "..#..#..", ".#....#."],
  [".#....#.", ".######.", "#.#..#.#", ".######.", "#.#..#.#", "..#..#.."],
  ["..####..", ".######.", "#.####.#", ".#....#.", "..#..#..", ".#....#."],
];

const COLOURS = ["#61dafb", "#5dff8a", "#ffc23d", "#ff7a33", "#d8c6ff"];

function paint(ctx: CanvasRenderingContext2D, state: InvaderState) {
  ctx.fillStyle = "#070b12";
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  for (let i = 0; i < 22; i++) {
    const x = (i * 47) % FIELD_W;
    const y = (i * 29) % 90;
    ctx.fillStyle = i % 5 === 0 ? "#9fb4d6" : "#243044";
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.fillStyle = "#1a2232";
  ctx.fillRect(0, 124, FIELD_W, 1);

  if (state.bonus) {
    const box = bonusBox(state.bonus);
    ctx.fillStyle = "#ff4f4f";
    ctx.fillRect(box.x, box.y + 2, box.w, 3);
    ctx.fillStyle = "#ffc23d";
    ctx.fillRect(box.x + 2, box.y, box.w - 4, 2);
    ctx.fillRect(box.x + 4, box.y + 5, 2, 1);
    ctx.fillRect(box.x + box.w - 6, box.y + 5, 2, 1);
    ctx.fillStyle = "#61dafb";
    ctx.fillRect(box.x + 6, box.y + 3, 4, 1);
  }

  for (const alien of state.aliens) {
    if (!alien.alive) continue;
    const box = alienBox(state, alien);
    const pattern = BUGS[alien.row % BUGS.length] ?? BUGS[0]!;
    const shift = state.frame % 2 === 0 ? 0 : 1;
    ctx.fillStyle = COLOURS[alien.row % COLOURS.length] ?? COLOURS[0]!;
    pattern.forEach((row, py) => {
      for (let px = 0; px < row.length; px++) {
        const bit = row[(px + shift) % row.length];
        if (bit === "#") ctx.fillRect(box.x + px, box.y + py, 1, 1);
      }
    });
  }

  for (const shot of state.shots) {
    ctx.fillStyle = shot.kind === "player" ? "#5dff8a" : "#ff4f4f";
    ctx.fillRect(Math.round(shot.x), Math.round(shot.y), 2, 4);
  }

  const ship = playerBox(state);
  ctx.fillStyle = "#ff7a33";
  ctx.fillRect(ship.x + 5, ship.y, 2, 2);
  ctx.fillRect(ship.x + 2, ship.y + 2, 8, 2);
  ctx.fillRect(ship.x, ship.y + 4, 12, 2);
  ctx.fillStyle = "#f4f1e8";
  ctx.fillRect(ship.x + 5, ship.y + 4, 2, 1);

  if (state.status !== "play") {
    ctx.fillStyle = "rgba(5, 7, 10, 0.72)";
    ctx.fillRect(0, 48, FIELD_W, 36);
  }
}

/**
 * The cabinet fills the screen. Arrows or A and D move, Space shoots. The buttons do the same
 * for a finger. Esc is handled by the room, which leaves the cabinet.
 */
export function Invaders({ onClose }: { onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<InvaderState>(createInvaders());
  const inputRef = useRef<InvaderInput>({ left: false, right: false, fire: false });
  const [hud, setHud] = useState({ score: 0, lives: 3, wave: 1, status: "play" as InvaderState["status"] });

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let frame = 0;
    let last = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      const next = tickInvaders(stateRef.current, dt, inputRef.current);
      stateRef.current = next;
      if (dt > 0) inputRef.current = { ...inputRef.current, fire: false };
      paint(ctx, next);
      setHud((current) =>
        current.score === next.score && current.lives === next.lives && current.status === next.status && current.wave === next.wave
          ? current
          : { score: next.score, lives: next.lives, wave: next.wave, status: next.status },
      );
    };
    paint(ctx, stateRef.current);
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (key === "arrowleft" || key === "a") {
        inputRef.current.left = true;
        event.preventDefault();
      } else if (key === "arrowright" || key === "d") {
        inputRef.current.right = true;
        event.preventDefault();
      } else if (key === " " || key === "arrowup" || key === "w") {
        const target = event.target as HTMLElement | null;
        if (target?.tagName === "BUTTON") return;
        inputRef.current.fire = true;
        event.preventDefault();
      }
    };
    const up = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (key === "arrowleft" || key === "a") inputRef.current.left = false;
      else if (key === "arrowright" || key === "d") inputRef.current.right = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  const hold = (dir: "left" | "right", on: boolean) => {
    inputRef.current[dir] = on;
  };

  const again = () => {
    stateRef.current = createInvaders();
    setHud({ score: 0, lives: 3, wave: 1, status: "play" });
  };

  const banner =
    hud.status === "rest" ? `Wave ${hud.wave} is clear.` : hud.status === "lost" ? "They reached the ship." : "Arrows or A D to move. Space to shoot. Esc to leave.";

  return (
    <div className="arcade-full" role="dialog" aria-modal="true" aria-label="Arcade cabinet">
      <button type="button" className="arcade-close" onClick={onClose}>
        Close <kbd>Esc</kbd>
      </button>
      <canvas ref={canvasRef} className="invaders-screen" width={FIELD_W} height={FIELD_H} aria-hidden="true" />
      <p className="invaders-hud" role="status">
        <span>Score {hud.score}</span>
        <span>Wave {hud.wave}</span>
        <span>Ships {hud.lives}</span>
      </p>
      <p className="panel-fine">{banner}</p>
      <div className="invaders-controls">
        <button type="button" aria-label="Move left" onPointerDown={() => hold("left", true)} onPointerUp={() => hold("left", false)} onPointerCancel={() => hold("left", false)} onPointerLeave={() => hold("left", false)}>
          Left
        </button>
        <button type="button" className="is-fire" aria-label="Shoot" onPointerDown={() => (inputRef.current.fire = true)}>
          Fire
        </button>
        <button type="button" aria-label="Move right" onPointerDown={() => hold("right", true)} onPointerUp={() => hold("right", false)} onPointerCancel={() => hold("right", false)} onPointerLeave={() => hold("right", false)}>
          Right
        </button>
      </div>
      {hud.status === "lost" && (
        <button type="button" className="panel-action" onClick={again}>
          Play again
        </button>
      )}
    </div>
  );
}
