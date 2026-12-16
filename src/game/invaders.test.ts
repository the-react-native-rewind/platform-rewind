import { describe, expect, it } from "vitest";
import { alienBox, createInvaders, playerBox, tickInvaders, type InvaderInput, type InvaderState } from "./invaders";

const still: InvaderInput = { left: false, right: false, fire: false };
const rng = () => 0;

function at(state: InvaderState, patch: Partial<InvaderState>): InvaderState {
  return { ...state, ...patch, formation: patch.formation ?? state.formation, aliens: patch.aliens ?? state.aliens, shots: patch.shots ?? state.shots };
}

describe("invaders", () => {
  it("starts with a full wave and three ships", () => {
    const state = createInvaders();
    expect(state.status).toBe("play");
    expect(state.lives).toBe(3);
    expect(state.aliens.filter((alien) => alien.alive)).toHaveLength(18);
  });

  it("moves the ship and stops it at the wall", () => {
    const left = tickInvaders(createInvaders(), 3, { ...still, left: true }, rng);
    const right = tickInvaders(createInvaders(), 3, { ...still, right: true }, rng);
    expect(left.playerX).toBeLessThan(createInvaders().playerX);
    expect(left.playerX).toBeGreaterThanOrEqual(4);
    expect(right.playerX).toBeGreaterThan(createInvaders().playerX);
    expect(right.playerX + 12).toBeLessThanOrEqual(192);
  });

  it("fires one shot at a time", () => {
    const fired = tickInvaders(createInvaders(), 0.05, { ...still, fire: true }, rng);
    expect(fired.shots.filter((shot) => shot.kind === "player")).toHaveLength(1);
    const held = tickInvaders(fired, 0.05, { ...still, fire: true }, rng);
    expect(held.shots.filter((shot) => shot.kind === "player")).toHaveLength(1);
  });

  it("removes an invader a shot lands on and scores it", () => {
    const start = createInvaders();
    const alien = start.aliens[0]!;
    const box = alienBox(start, alien);
    const hit = tickInvaders(
      at(start, { shots: [{ x: box.x + 2, y: box.y + 1, vy: -1, kind: "player" }] }),
      0.01,
      still,
      rng,
    );
    expect(hit.aliens[0]?.alive).toBe(false);
    expect(hit.score).toBe(10);
    expect(hit.shots.some((shot) => shot.kind === "player")).toBe(false);
  });

  it("clears the wave when the last invader is hit", () => {
    const start = createInvaders();
    const aliens = start.aliens.map((alien, index) => ({ ...alien, alive: index === 0 }));
    const box = alienBox(start, aliens[0]!);
    const hit = tickInvaders(at(start, { aliens, shots: [{ x: box.x + 2, y: box.y + 1, vy: -1, kind: "player" }] }), 0.01, still, rng);
    expect(hit.status).toBe("won");
  });

  it("turns the formation around at a wall instead of leaving the field", () => {
    const start = at(createInvaders(), { formation: { x: 2, y: 18, dir: -1 }, march: 10 });
    const next = tickInvaders(start, 0.05, still, rng);
    expect(next.formation.y).toBeGreaterThan(18);
    for (const alien of next.aliens) expect(alienBox(next, alien).x).toBeGreaterThanOrEqual(0);
  });

  it("ends the wave when an invader reaches the ship", () => {
    const start = at(createInvaders(), { formation: { x: 18, y: 130, dir: 1 } });
    const next = tickInvaders(start, 0.01, still, rng);
    expect(next.status).toBe("lost");
  });

  it("ends the wave when a shot hits the last ship", () => {
    const start = at(createInvaders(), { lives: 1 });
    const ship = playerBox(start);
    const next = tickInvaders(at(start, { shots: [{ x: ship.x + 2, y: ship.y + 1, vy: 1, kind: "alien" }] }), 0.01, still, rng);
    expect(next.lives).toBe(0);
    expect(next.status).toBe("lost");
  });

  it("does not keep playing after the wave ends", () => {
    const won = at(createInvaders(), { status: "won", score: 40 });
    const next = tickInvaders(won, 1, { left: true, right: false, fire: true }, rng);
    expect(next).toBe(won);
  });
});
