import { describe, expect, it } from "vitest";
import {
  FIELD_W,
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

  it("cracks a shield on the first hit and breaks the invader on the next", () => {
    const start = createInvaders();
    const aliens = start.aliens.map((alien, index) => (index === 0 ? { ...alien, shield: 2, shieldMax: 2 } : alien));
    const box = alienBox(start, aliens[0]!);
    const shot = { x: box.x + 2, y: box.y + 1, vx: 0, vy: -1, kind: "player" as const, pierce: 0 };
    const cracked = tickInvaders(at(start, { aliens, shots: [{ ...shot }] }), 0.01, still, rng);
    expect(cracked.aliens[0]?.alive).toBe(true);
    expect(cracked.aliens[0]?.shield).toBe(1);
    expect(cracked.score).toBe(0);
    const broken = tickInvaders(at(cracked, { shots: [{ ...shot }] }), 0.01, still, rng);
    expect(broken.aliens[0]?.alive).toBe(false);
    expect(broken.aliens[0]?.shield).toBe(0);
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
    expect(next.aliens.filter((alien) => alien.alive).length).toBeGreaterThan(24);
    expect(next.aliens.some((alien) => alien.shield > 0)).toBe(true);
    expect(next.cooldownMax).toBeLessThan(start.cooldownMax);
    expect(next.marchEvery).toBeLessThan(start.marchEvery);
    expect(next.fireEvery).toBeLessThan(start.fireEvery);
    expect(next.mothership).toBeNull();
  });

  it("sends a mothership from wave 4 and lets shots bring it down", () => {
    const choosing = at(createInvaders(), { status: "choose", wave: 3, offers: ["hull", "plate", "rapid"] });
    const wave = choosePower(choosing, "hull");
    expect(wave.wave).toBe(4);
    expect(wave.lives).toBe(4);
    expect(wave.mothership).not.toBeNull();
    expect(wave.mothership!.hp).toBeGreaterThan(3);
    const mother = { ...wave.mothership!, hp: 1, x: 80 };
    const box = mothershipBox(mother);
    const wounded = tickInvaders(
      at(wave, { mothership: mother, shots: [{ x: box.x + 4, y: box.y + 2, vx: 0, vy: -1, kind: "player", pierce: 0 }] }),
      0.01,
      still,
      rng,
    );
    expect(wounded.mothership).toBeNull();
    expect(wounded.score).toBe(120);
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

  it("keeps escalating well past the opening waves", () => {
    const late = choosePower(at(createInvaders(), { status: "choose", wave: 7, offers: ["rapid", "plate", "nova"] }), "nova");
    expect(late.wave).toBe(8);
    expect(late.pulseRadius).toBe(62);
    expect(late.mothership).not.toBeNull();
    expect(late.marchEvery).toBeLessThan(createInvaders().marchEvery);
    expect(late.aliens.filter((alien) => alien.shield > 0).length).toBeGreaterThan(8);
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
