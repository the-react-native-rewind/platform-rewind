"use client";

import { useEffect, useRef, useState } from "react";
import {
  FIELD_H,
  FIELD_W,
  POWER_LABEL,
  alienBox,
  choosePower,
  createInvaders,
  mothershipBox,
  playerBox,
  tickInvaders,
  type InvaderInput,
  type InvaderState,
  type PowerId,
} from "@/game/invaders";

const BUGS = [
  ["..#..#..", ".######.", "##.##.##", ".######.", "..#..#..", ".#....#."],
  [".#....#.", ".######.", "#.#..#.#", ".######.", "#.#..#.#", "..#..#.."],
  ["..####..", ".######.", "#.####.#", ".#....#.", "..#..#..", ".#....#."],
];

const COLOURS = ["#61dafb", "#5dff8a", "#ffc23d", "#ff7a33", "#d8c6ff"];

function paint(ctx: CanvasRenderingContext2D, state: InvaderState) {
  ctx.fillStyle = "#070b12";
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  for (let i = 0; i < 40; i++) {
    const x = (i * 47) % FIELD_W;
    const y = (i * 29) % 140;
    ctx.fillStyle = i % 5 === 0 ? "#9fb4d6" : "#243044";
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.fillStyle = "#10151c";
  ctx.fillRect(0, 152, FIELD_W, FIELD_H - 152);
  ctx.fillStyle = "#1a2232";
  ctx.fillRect(0, 152, FIELD_W, 1);

  if (state.mothership && state.mothership.hp > 0) {
    const box = mothershipBox(state.mothership);
    ctx.fillStyle = "#c9a24a";
    ctx.fillRect(box.x, box.y + 3, box.w, 4);
    ctx.fillStyle = "#ff4f4f";
    ctx.fillRect(box.x + 4, box.y, 6, 3);
    ctx.fillRect(box.x + box.w - 10, box.y, 6, 3);
    ctx.fillStyle = "#61dafb";
    ctx.fillRect(box.x + 14, box.y + 4, 8, 2);
    ctx.fillStyle = "#3b455b";
    ctx.fillRect(box.x, box.y + box.h, box.w, 2);
    ctx.fillStyle = "#5dff8a";
    const span = Math.max(1, Math.round((box.w * state.mothership.hp) / (4 + Math.floor(state.wave / 2))));
    ctx.fillRect(box.x, box.y + box.h, Math.min(box.w, span), 2);
  }

  for (const alien of state.aliens) {
    if (!alien.alive) continue;
    const box = alienBox(state, alien);
    const pattern = BUGS[alien.row % BUGS.length] ?? BUGS[0]!;
    const shift = state.frame % 2 === 0 ? 0 : 1;
    ctx.fillStyle = COLOURS[alien.row % COLOURS.length] ?? COLOURS[0]!;
    pattern.forEach((row, py) => {
      for (let px = 0; px < row.length; px++) {
        if (row[(px + shift) % row.length] === "#") ctx.fillRect(box.x + px + 2, box.y + py, 1, 1);
      }
    });
    if (alien.shield > 0) {
      ctx.fillStyle = "#9ad7ff";
      ctx.fillRect(box.x, box.y - 2, box.w, 1);
      ctx.fillRect(box.x, box.y - 1, 1, box.h + 1);
      ctx.fillRect(box.x + box.w - 1, box.y - 1, 1, box.h + 1);
    }
  }

  for (const shot of state.shots) {
    ctx.fillStyle = shot.kind === "player" ? "#5dff8a" : "#ff4f4f";
    ctx.fillRect(Math.round(shot.x), Math.round(shot.y), 2, 4);
  }

  const ship = playerBox(state);
  ctx.fillStyle = "#ff7a33";
  ctx.fillRect(ship.x + 6, ship.y, 2, 2);
  ctx.fillRect(ship.x + 2, ship.y + 2, 10, 2);
  ctx.fillRect(ship.x, ship.y + 4, ship.w, 2);
  ctx.fillStyle = "#f4f1e8";
  ctx.fillRect(ship.x + 6, ship.y + 4, 2, 1);
  if (state.plates > 0) {
    ctx.fillStyle = "#9ad7ff";
    ctx.fillRect(ship.x - 1, ship.y + 1, ship.w + 2, 1);
  }
}

type Hud = {
  score: number;
  lives: number;
  plates: number;
  pulse: number;
  wave: number;
  status: InvaderState["status"];
  offers: PowerId[];
};

function readHud(state: InvaderState): Hud {
  return {
    score: state.score,
    lives: state.lives,
    plates: state.plates,
    pulse: state.pulseCharges,
    wave: state.wave,
    status: state.status,
    offers: state.offers,
  };
}

/**
 * The cabinet fills the screen. Arrows or A and D move, Space shoots, E fires the pulse.
 * The buttons do the same for a finger. Esc is handled by the room, which leaves the cabinet.
 */
export function Invaders({ onClose }: { onClose: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<InvaderState>(createInvaders());
  const inputRef = useRef<InvaderInput>({ left: false, right: false, fire: false, pulse: false });
  const pulseHeld = useRef(false);
  const [hud, setHud] = useState<Hud>({ score: 0, lives: 3, plates: 0, pulse: 2, wave: 1, status: "play", offers: [] });

  useEffect(() => {
    rootRef.current?.focus();
  }, []);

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
      if (dt > 0) inputRef.current = { ...inputRef.current, fire: false, pulse: false };
      paint(ctx, next);
      setHud((current) => {
        const incoming = readHud(next);
        const sameOffers = current.offers.length === incoming.offers.length && current.offers.every((id, index) => id === incoming.offers[index]);
        return current.score === incoming.score &&
          current.lives === incoming.lives &&
          current.plates === incoming.plates &&
          current.pulse === incoming.pulse &&
          current.status === incoming.status &&
          current.wave === incoming.wave &&
          sameOffers
          ? current
          : incoming;
      });
    };
    paint(ctx, stateRef.current);
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const target = event.target as HTMLElement | null;
      const onCabinetButton = target?.tagName === "BUTTON" && Boolean(target.closest(".arcade-full"));
      if (key === "arrowleft" || key === "a") {
        inputRef.current.left = true;
        event.preventDefault();
      } else if (key === "arrowright" || key === "d") {
        inputRef.current.right = true;
        event.preventDefault();
      } else if (key === " " || key === "arrowup" || key === "w") {
        if (onCabinetButton) return;
        inputRef.current.fire = true;
        event.preventDefault();
      } else if (key === "e") {
        if (onCabinetButton || pulseHeld.current) return;
        pulseHeld.current = true;
        inputRef.current.pulse = true;
        event.preventDefault();
      } else if (stateRef.current.status === "choose" && (key === "1" || key === "2" || key === "3")) {
        const id = stateRef.current.offers[Number(key) - 1];
        if (!id) return;
        stateRef.current = choosePower(stateRef.current, id);
        event.preventDefault();
      }
    };
    const up = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (key === "arrowleft" || key === "a") inputRef.current.left = false;
      else if (key === "arrowright" || key === "d") inputRef.current.right = false;
      else if (key === "e") pulseHeld.current = false;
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

  const take = (id: PowerId) => {
    stateRef.current = choosePower(stateRef.current, id);
    setHud(readHud(stateRef.current));
  };

  const again = () => {
    stateRef.current = createInvaders();
    setHud(readHud(stateRef.current));
  };

  return (
    <div ref={rootRef} className="arcade-full" role="dialog" aria-modal="true" aria-label="Arcade cabinet" tabIndex={-1}>
      <canvas ref={canvasRef} className="invaders-screen" width={FIELD_W} height={FIELD_H} aria-hidden="true" />
      <p className="invaders-hud" role="status">
        <span>Score {hud.score}</span>
        <span>Wave {hud.wave}</span>
        <span>Ships {hud.lives}</span>
        <span>Plate {hud.plates}</span>
        <span>Pulse {hud.pulse}</span>
      </p>
      <button type="button" className="arcade-close" onClick={onClose}>
        Close
      </button>
      {hud.status === "choose" && (
        <div className="invaders-choices" role="group" aria-label="Choose a power">
          {hud.offers.map((id, index) => (
            <button key={id} type="button" onClick={() => take(id)}>
              {index + 1} {POWER_LABEL[id]}
            </button>
          ))}
        </div>
      )}
      {hud.status === "lost" && (
        <button type="button" className="panel-action invaders-again" onClick={again}>
          Play again
        </button>
      )}
      <div className="invaders-controls">
        <button type="button" aria-label="Move left" onPointerDown={() => hold("left", true)} onPointerUp={() => hold("left", false)} onPointerCancel={() => hold("left", false)} onPointerLeave={() => hold("left", false)}>
          Left
        </button>
        <button type="button" aria-label="Pulse" onPointerDown={() => (inputRef.current.pulse = true)}>
          Pulse
        </button>
        <button type="button" className="is-fire" aria-label="Shoot" onPointerDown={() => (inputRef.current.fire = true)}>
          Fire
        </button>
        <button type="button" aria-label="Move right" onPointerDown={() => hold("right", true)} onPointerUp={() => hold("right", false)} onPointerCancel={() => hold("right", false)} onPointerLeave={() => hold("right", false)}>
          Right
        </button>
      </div>
    </div>
  );
}
