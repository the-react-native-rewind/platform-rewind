"use client";

import { useEffect, useRef, useState } from "react";
import { sound } from "@/game/sound";
import {
  FIELD_H,
  FIELD_W,
  PLAYER_Y,
  POWER_BLURB,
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

const SHIELD_FULL = ["..##########..", ".############.", "###..####..###", "##....##....##", "#............#", "##....##....##", "###..####..###", ".############.", "..##########.."];
const SHIELD_CHIPPED = ["..######..##..", ".#####...####.", "###..##..##.##", "##....##....#.", "#............#", "##....#.....##", "###....##..###", ".########.###.", "..######..##.."];
const SHIELD_CRACKED = ["..####....##..", ".###...##.###.", "##.....#....##", "#............#", "#......##....#", "##..#........#", "#.....##...##.", ".####....###..", "..##....####.."];

function paintShield(ctx: CanvasRenderingContext2D, x: number, y: number, pattern: string[], color: string) {
  pattern.forEach((row, py) => {
    for (let px = 0; px < row.length; px++) {
      if (row[px] === "#") ctx.fillRect(x + px, y + py, 1, 1);
    }
  });
  ctx.fillStyle = color;
  pattern.forEach((row, py) => {
    for (let px = 0; px < row.length; px++) {
      if (row[px] === "#") ctx.fillRect(x + px, y + py, 1, 1);
    }
  });
}

function paintRing(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, color: string) {
  const steps = Math.max(16, Math.floor(radius * 5));
  ctx.fillStyle = color;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    ctx.fillRect(Math.round(cx + Math.cos(angle) * radius), Math.round(cy + Math.sin(angle) * radius), 1, 1);
  }
}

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
    const span = Math.max(1, Math.round((box.w * state.mothership.hp) / Math.max(1, state.mothership.maxHp)));
    ctx.fillRect(box.x, box.y + box.h, Math.min(box.w, span), 2);
    if (state.mothership.boss) {
      ctx.fillStyle = "#ffd27a";
      ctx.fillRect(box.x + 8, box.y + 8, box.w - 16, 3);
      ctx.fillStyle = "#ff4f4f";
      for (let gun = 0; gun < 5; gun++) ctx.fillRect(box.x + 8 + gun * 12, box.y + box.h - 2, 3, 3);
    }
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
      const full = alien.shield === alien.shieldMax;
      const cracked = alien.shield === 1 && alien.shieldMax > 1;
      const pattern = full ? SHIELD_FULL : cracked ? SHIELD_CRACKED : SHIELD_CHIPPED;
      const color = full ? "#e7f7ff" : cracked ? "#6f9bb8" : "#9ad7ff";
      ctx.fillStyle = "#16324a";
      paintShield(ctx, box.x - 1, box.y - 1, pattern, color);
    }
  }

  if (state.pulseFx) {
    const ship = playerBox(state);
    const cx = ship.x + ship.w / 2;
    const cy = ship.y + ship.h / 2;
    const grown = Math.max(4, state.pulseFx.radius * (state.pulseFx.life / 0.36));
    paintRing(ctx, cx, cy, grown, "#e7f7ff");
    paintRing(ctx, cx, cy, grown * 0.62, "#7ee0ff");
  }

  for (const shot of state.shots) {
    if (shot.beam) {
      ctx.fillStyle = "#7ee0ff";
      ctx.fillRect(Math.round(shot.x), 0, 2, PLAYER_Y);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(Math.round(shot.x), 0, 1, PLAYER_Y);
      continue;
    }
    ctx.fillStyle = shot.homing ? "#d8c6ff" : shot.kind === "player" ? "#5dff8a" : "#ff4f4f";
    ctx.fillRect(Math.round(shot.x), Math.round(shot.y), shot.homing ? 3 : 2, 4);
  }

  const ship = playerBox(state);
  ctx.fillStyle = "#ff7a33";
  ctx.fillRect(ship.x + 6, ship.y, 2, 2);
  ctx.fillRect(ship.x + 2, ship.y + 2, 10, 2);
  ctx.fillRect(ship.x, ship.y + 4, ship.w, 2);
  ctx.fillStyle = "#f4f1e8";
  ctx.fillRect(ship.x + 6, ship.y + 4, 2, 1);
  ctx.fillStyle = "#9ad7ff";
  if (state.plates >= 1) ctx.fillRect(ship.x - 1, ship.y - 2, ship.w + 2, 1);
  if (state.plates >= 2) {
    ctx.fillRect(ship.x - 2, ship.y - 1, 1, ship.h + 1);
    ctx.fillRect(ship.x + ship.w + 1, ship.y - 1, 1, ship.h + 1);
  }
  if (state.plates >= 3) ctx.fillRect(ship.x - 1, ship.y + ship.h + 1, ship.w + 2, 1);
  if (state.plates >= 4) ctx.fillRect(ship.x + 1, ship.y - 4, ship.w - 2, 1);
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
 * The cabinet fills the screen. The ship fires on its own. Arrows or A and D move, E fires the pulse.
 * The buttons do the same for a finger. Esc is handled by the room, which leaves the cabinet.
 */
export function Invaders({ onClose }: { onClose: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<InvaderState>(createInvaders());
  const inputRef = useRef<InvaderInput>({ left: false, right: false, pulse: false });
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
      const before = stateRef.current;
      const next = tickInvaders(before, dt, inputRef.current);
      stateRef.current = next;
      // The cabinet's own speaker: a zap per shot, a burst per kill, a sweep per pulse, a crackle per hit taken.
      const playerShots = (state: InvaderState) => state.shots.reduce((count, shot) => (shot.kind === "player" ? count + 1 : count), 0);
      if (playerShots(next) > playerShots(before)) sound.play("zap");
      if (next.score > before.score) sound.play("boom");
      if (!before.pulseFx && next.pulseFx) sound.play("pulse");
      if (next.lives < before.lives) sound.play("glitch");
      if (dt > 0) inputRef.current = { ...inputRef.current, pulse: false };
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
      } else if (key === "e" && event.code !== "Enter" && event.code !== "NumpadEnter") {
        // A held key that opened the cabinet arrives as repeats. Only a fresh E spends a charge.
        if (event.repeat || onCabinetButton || pulseHeld.current) return;
        pulseHeld.current = true;
        inputRef.current.pulse = true;
        event.preventDefault();
      } else if (stateRef.current.status === "choose" && (key === "1" || key === "2" || key === "3")) {
        const id = stateRef.current.offers[Number(key) - 1];
        if (!id) return;
        stateRef.current = choosePower(stateRef.current, id);
        sound.play("powerup");
        setHud(readHud(stateRef.current));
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
  }, [setHud]);

  const hold = (dir: "left" | "right", on: boolean) => {
    inputRef.current[dir] = on;
  };

  const take = (id: PowerId) => {
    stateRef.current = choosePower(stateRef.current, id);
    sound.play("powerup");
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
        <span className="invaders-ships" aria-label={`${hud.lives} ships`}>
          <b>{hud.lives}</b>
          {Array.from({ length: Math.max(hud.lives, 1) }, (_, index) => (
            <i key={index} className={index < hud.lives ? undefined : "is-empty"} />
          ))}
        </span>
        <span className="invaders-plates" aria-label={`${hud.plates} plates`}>
          {hud.plates === 0 ? <i className="is-empty" /> : Array.from({ length: hud.plates }, (_, index) => <i key={index} />)}
        </span>
        <span className="invaders-pulses" aria-label={`${hud.pulse} pulses`}>
          {Array.from({ length: Math.max(hud.pulse, 1) }, (_, index) => (
            <i key={index} className={index < hud.pulse ? undefined : "is-empty"} />
          ))}
        </span>
      </p>
      <button type="button" className="arcade-close" onClick={onClose}>
        Close
      </button>
      {hud.status === "choose" && (
        <div className="invaders-choices" role="group" aria-label="Choose a power">
          {hud.offers.map((id, index) => (
            <button key={id} type="button" onClick={() => take(id)}>
              <span>
                {index + 1} {POWER_LABEL[id]}
              </span>
              <small>{POWER_BLURB[id]}</small>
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
        <button
          type="button"
          tabIndex={-1}
          aria-label="Pulse"
          onPointerDown={(event) => {
            event.preventDefault();
            inputRef.current.pulse = true;
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") event.preventDefault();
          }}
        >
          Pulse
        </button>
        <button type="button" aria-label="Move right" onPointerDown={() => hold("right", true)} onPointerUp={() => hold("right", false)} onPointerCancel={() => hold("right", false)} onPointerLeave={() => hold("right", false)}>
          Right
        </button>
      </div>
    </div>
  );
}
