import { describe, expect, it } from "vitest";
import {
  FIELD_W,
  MAX_PLAYER_SHOTS,
  PLAYER_W,
  PLAYER_Y,
  POWER_BLURB,
  POWER_IDS,
  POWER_LABEL,
  alienBox,
  choosePower,
  createInvaders,
  mothershipBox,
  playerBox,
  tickInvaders,
  type InvaderInput,
  type InvaderState,
} from "./invaders";

const still: InvaderInput = { left: false, right: false, pulse: false };
const rng = () => 0;

function at(state: InvaderState, patch: Partial<InvaderState>): InvaderState {
  return {
    ...state,
    ...patch,
    formation: patch.formation ?? state.formation,
    aliens: patch.aliens ?? state.aliens,
    shots: patch.shots ?? state.shots,
    offers: patch.offers ?? state.offers,
  };
}

describe("invaders", () => {
  it("starts a long run with three ships, two pulses, and no shields yet", () => {
    const state = createInvaders();
    expect(state.status).toBe("play");
    expect(state.lives).toBe(3);
    expect(state.pulseCharges).toBe(2);
    expect(state.wave).toBe(1);
    expect(state.mothership).toBeNull();
    expect(state.aliens.filter((alien) => alien.alive)).toHaveLength(24);
    expect(state.aliens.every((alien) => alien.shield === 0)).toBe(true);
  });

  it("moves the ship and stops it at the wall", () => {
    const left = tickInvaders(createInvaders(), 3, { ...still, left: true }, rng);
    const right = tickInvaders(createInvaders(), 3, { ...still, right: true }, rng);
    expect(left.playerX).toBeLessThan(createInvaders().playerX);
    expect(left.playerX).toBeGreaterThanOrEqual(6);
    expect(right.playerX).toBeGreaterThan(createInvaders().playerX);
    expect(right.playerX + PLAYER_W).toBeLessThanOrEqual(FIELD_W);
  });

  it("fires on its own and waits out the cooldown", () => {
    const fired = tickInvaders(createInvaders(), 0.05, still, rng);
    expect(fired.shots.filter((shot) => shot.kind === "player")).toHaveLength(1);
    const held = tickInvaders(fired, 0.05, still, rng);
    expect(held.shots.filter((shot) => shot.kind === "player")).toHaveLength(1);
    const again = tickInvaders(held, 0.4, still, rng);
    expect(again.shots.filter((shot) => shot.kind === "player").length).toBeGreaterThan(1);
  });

  it("names every power and gives it a description", () => {
    expect(POWER_IDS).not.toContain("autofire");
    for (const id of POWER_IDS) {
      expect(POWER_LABEL[id].length).toBeGreaterThan(3);
      expect(POWER_BLURB[id].length).toBeGreaterThan(12);
    }
  });

  it("removes an unshielded invader a shot lands on and scores it", () => {
    const start = createInvaders();
    const alien = start.aliens[0]!;
    const box = alienBox(start, alien);
    const hit = tickInvaders(at(start, { shots: [{ x: box.x + 2, y: box.y + 1, vx: 0, vy: -1, kind: "player", pierce: 0 }] }), 0.01, still, rng);
    expect(hit.aliens[0]?.alive).toBe(false);
    expect(hit.score).toBe(10);
  });

  it("lets a shield soak hits, then the hull", () => {
    const start = createInvaders();
    const aliens = start.aliens.map((alien, index) => (index === 0 ? { ...alien, shield: 2, shieldMax: 2, hp: 1 } : alien));
    const box = alienBox(start, aliens[0]!);
    const shot = { x: box.x + 2, y: box.y + 1, vx: 0, vy: -1, kind: "player" as const, pierce: 0 };
    const cracked = tickInvaders(at(start, { aliens, shots: [{ ...shot }] }), 0.01, still, rng);
    expect(cracked.aliens[0]?.alive).toBe(true);
    expect(cracked.aliens[0]?.shield).toBe(1);
    expect(cracked.score).toBe(0);
    const open = tickInvaders(at(cracked, { shots: [{ ...shot }] }), 0.01, still, rng);
    expect(open.aliens[0]?.alive).toBe(true);
    expect(open.aliens[0]?.shield).toBe(0);
    expect(open.score).toBe(0);
    const broken = tickInvaders(at(open, { shots: [{ ...shot }] }), 0.01, still, rng);
    expect(broken.aliens[0]?.alive).toBe(false);
    expect(broken.score).toBe(10);
  });

  it("offers three powers when a wave falls, and the choice starts a harder wave", () => {
    const start = createInvaders();
    const aliens = start.aliens.map((alien, index) => ({ ...alien, alive: index === 0 }));
    const box = alienBox(start, aliens[0]!);
    const hit = tickInvaders(at(start, { aliens, shots: [{ x: box.x + 2, y: box.y + 1, vx: 0, vy: -1, kind: "player", pierce: 0 }] }), 0.01, still, rng);
    expect(hit.status).toBe("choose");
    expect(hit.wave).toBe(1);
    expect(hit.offers).toHaveLength(3);
    expect(new Set(hit.offers).size).toBe(3);
    const waiting = tickInvaders(hit, 2, still, rng);
    expect(waiting).toBe(hit);
    const next = choosePower(hit, hit.offers[0]!);
    expect(next.status).toBe("play");
    expect(next.wave).toBe(2);
    expect(next.laser).toBe(true);
    expect(next.aliens.filter((alien) => alien.alive)).toHaveLength(24);
    expect(next.aliens.some((alien) => alien.shield > 0)).toBe(true);
    expect(next.formation.y).toBe(start.formation.y);
    expect(next.marchEvery).toBeGreaterThan(0.45);
    expect(next.mothership).toBeNull();
  });

  it("gives an extra ship that is still there after the next wave starts", () => {
    const choosing = at(createInvaders(), { status: "choose", wave: 1, offers: ["hull", "plate", "laser"] });
    const wave = choosePower(choosing, "hull");
    expect(wave.wave).toBe(2);
    expect(wave.lives).toBe(4);
    expect(wave.mothership).toBeNull();
    const played = tickInvaders(wave, 0.2, still, rng);
    expect(played.lives).toBe(4);
  });

  it("sends a boss mothership every fifth wave and lets a shot bring it down", () => {
    const quiet = choosePower(at(createInvaders(), { status: "choose", wave: 3, offers: ["plate", "laser", "homing"] }), "plate");
    expect(quiet.wave).toBe(4);
    expect(quiet.mothership).toBeNull();
    const wave = choosePower(at(createInvaders(), { status: "choose", wave: 4, offers: ["plate", "laser", "homing"] }), "plate");
    expect(wave.wave).toBe(5);
    expect(wave.mothership?.boss).toBe(true);
    expect(wave.mothership!.w).toBeGreaterThan(60);
    expect(wave.mothership!.hp).toBeGreaterThan(15);
    const armed = { ...wave.mothership!, fire: 0 };
    const volley = tickInvaders(at(wave, { mothership: armed, fireCooldown: 5, shots: [] }), 0.01, still, rng);
    expect(volley.shots.filter((shot) => shot.kind === "alien").length).toBeGreaterThanOrEqual(6);
    const mother = { ...wave.mothership!, hp: 1 };
    const box = mothershipBox(mother);
    const wounded = tickInvaders(
      at(wave, { mothership: mother, fireCooldown: 5, shots: [{ x: box.x + 4, y: box.y + 2, vx: 0, vy: -1, kind: "player", pierce: 0 }] }),
      0.01,
      still,
      rng,
    );
    expect(wounded.mothership).toBeNull();
    expect(wounded.score).toBe(420);
  });

  it("spends a pulse charge only on invaders near the ship", () => {
    const start = createInvaders();
    const formation = { x: start.playerX - 4, y: PLAYER_Y - 18, dir: 1 as const };
    const pulsed = tickInvaders(at(start, { formation, march: 0 }), 0.05, { ...still, pulse: true }, rng);
    expect(pulsed.pulseCharges).toBe(1);
    expect(pulsed.pulseFx?.radius).toBe(48);
    expect(pulsed.pulseFx?.life).toBeGreaterThan(0);
    expect(pulsed.aliens.find((alien) => alien.col === 0 && alien.row === 0)?.alive).toBe(false);
    expect(pulsed.aliens.find((alien) => alien.col === 7 && alien.row === 0)?.alive).toBe(true);
    const empty = tickInvaders(at(start, { formation, pulseCharges: 0, fireCooldown: 1, shots: [] }), 0.05, { ...still, pulse: true }, rng);
    expect(empty.pulseCharges).toBe(0);
    expect(empty.pulseFx).toBeNull();
    expect(empty.aliens.every((alien) => alien.alive)).toBe(true);
  });

  it("lets a hull plate soak a hit", () => {
    const start = at(createInvaders(), { plates: 1, lives: 2 });
    const ship = playerBox(start);
    const soaked = tickInvaders(at(start, { shots: [{ x: ship.x + 2, y: ship.y + 1, vx: 0, vy: 1, kind: "alien", pierce: 0 }] }), 0.01, still, rng);
    expect(soaked.lives).toBe(2);
    expect(soaked.plates).toBe(0);
  });

  it("makes later waves tougher without dropping the formation onto the ship", () => {
    const late = choosePower(at(createInvaders(), { status: "choose", wave: 9, offers: ["drag", "plate", "homing"] }), "drag");
    const early = createInvaders();
    expect(late.wave).toBe(10);
    expect(late.mothership?.boss).toBe(true);
    expect(late.formation.y).toBe(early.formation.y);
    expect(late.stepX).toBe(early.stepX);
    expect(late.marchEvery).toBeGreaterThan(0.4);
    expect(late.alienGuns).toBeGreaterThan(early.alienGuns);
    expect(late.aliens.every((alien) => alien.hp >= 2)).toBe(true);
    expect(late.aliens.filter((alien) => alien.shield > 0).length).toBeGreaterThan(4);
  });

  it("holds the ship to a handful of shots in the air", () => {
    const crowded = [0, 1, 2, 3].map((index) => ({ x: 20 + index * 8, y: 90, vx: 0, vy: -40, kind: "player" as const, pierce: 0 }));
    const next = tickInvaders(at(createInvaders(), { shots: crowded, fireCooldown: 0 }), 0.05, still, rng);
    expect(next.shots.filter((shot) => shot.kind === "player").length).toBeLessThanOrEqual(MAX_PLAYER_SHOTS);
  });

  it("brings a spent pulse back after a wait", () => {
    const start = at(createInvaders(), { pulseCharges: 1, pulseRegenTimer: 7.9, fireCooldown: 5, march: 0 });
    const next = tickInvaders(start, 0.2, still, rng);
    expect(next.pulseCharges).toBe(2);
    const full = tickInvaders(at(next, { pulseCharges: next.pulseMax, pulseRegenTimer: 20, fireCooldown: 5 }), 0.2, still, rng);
    expect(full.pulseCharges).toBe(next.pulseMax);
  });

  it("clears enemy bullets inside the pulse and leaves the far ones", () => {
    const start = createInvaders();
    const ship = playerBox(start);
    const near = { x: ship.x + 4, y: ship.y - 8, vx: 0, vy: 20, kind: "alien" as const, pierce: 0 };
    const far = { x: 8, y: 8, vx: 0, vy: 20, kind: "alien" as const, pierce: 0 };
    const next = tickInvaders(at(start, { shots: [near, far], fireCooldown: 5 }), 0.01, { ...still, pulse: true }, rng);
    const alienShots = next.shots.filter((shot) => shot.kind === "alien");
    expect(alienShots).toHaveLength(1);
    expect(alienShots[0]?.x).toBeCloseTo(8);
  });

  it("fires a beam down a column and a seeker that turns toward an invader", () => {
    const beam = tickInvaders(at(createInvaders(), { laser: true, fireCooldown: 0, shots: [] }), 0.05, still, rng);
    expect(beam.shots.some((shot) => shot.beam)).toBe(true);
    expect(beam.aliens.filter((alien) => !alien.alive).length).toBeGreaterThan(0);
    const aimed = { x: 8, y: 110, vx: 0, vy: -150, kind: "player" as const, pierce: 0, homing: true, damage: 2 };
    const seeker = tickInvaders(at(createInvaders(), { homing: true, fireCooldown: 5, shots: [aimed] }), 0.05, still, rng);
    const shot = seeker.shots.find((item) => item.homing);
    expect(shot?.damage).toBe(2);
    expect(shot?.vx).not.toBe(0);
  });

  it("bursts flak into a neighbour and adds a wing gun without breaking the cap", () => {
    const start = createInvaders();
    const box = alienBox(start, start.aliens[0]!);
    const flak = tickInvaders(
      at(start, { fireCooldown: 5, shots: [{ x: box.x + 2, y: box.y + 1, vx: 0, vy: -1, kind: "player", pierce: 0, flak: true }] }),
      0.01,
      still,
      rng,
    );
    expect(flak.aliens.find((alien) => alien.col === 0 && alien.row === 0)?.alive).toBe(false);
    expect(flak.aliens.find((alien) => alien.col === 0 && alien.row === 1)?.alive).toBe(false);
    expect(flak.aliens.find((alien) => alien.col === 3 && alien.row === 0)?.alive).toBe(true);
    const winged = tickInvaders(at(createInvaders(), { wing: true, fireCooldown: 0, shots: [] }), 0.05, still, rng);
    expect(winged.shots.filter((shot) => shot.kind === "player")).toHaveLength(2);
    const crowded = [0, 1, 2].map((index) => ({ x: 20 + index * 8, y: 90, vx: 0, vy: -40, kind: "player" as const, pierce: 0 }));
    const held = tickInvaders(at(createInvaders(), { wing: true, fireCooldown: 0, shots: crowded }), 0.05, still, rng);
    expect(held.shots.filter((shot) => shot.kind === "player")).toHaveLength(3);
  });

  it("turns the formation around at a wall instead of leaving the field", () => {
    const start = at(createInvaders(), { formation: { x: 2, y: 22, dir: -1 }, march: 10 });
    const next = tickInvaders(start, 0.05, still, rng);
    expect(next.formation.y).toBeGreaterThan(22);
    for (const alien of next.aliens) {
      if (alien.alive) expect(alienBox(next, alien).x).toBeGreaterThanOrEqual(0);
    }
  });

  it("ends the run when an invader reaches the ship", () => {
    const start = at(createInvaders(), { formation: { x: 24, y: 170, dir: 1 } });
    const next = tickInvaders(start, 0.01, still, rng);
    expect(next.status).toBe("lost");
  });

  it("ends the run when a shot hits the last ship", () => {
    const start = at(createInvaders(), { lives: 1 });
    const ship = playerBox(start);
    const next = tickInvaders(at(start, { shots: [{ x: ship.x + 2, y: ship.y + 1, vx: 0, vy: 1, kind: "alien", pierce: 0 }] }), 0.01, still, rng);
    expect(next.lives).toBe(0);
    expect(next.status).toBe("lost");
  });

  it("does not keep playing after the ship is lost", () => {
    const lost = at(createInvaders(), { status: "lost", score: 40 });
    const next = tickInvaders(lost, 1, { ...still, left: true, pulse: true }, rng);
    expect(next).toBe(lost);
  });
});
