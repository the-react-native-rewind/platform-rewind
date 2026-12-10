import { describe, expect, it } from "vitest";
import { feetBox, HATCH, maps, overlaps, type GameMap } from "./room";
import { bayer, nextWindowGlitch } from "./sim";

function free(map: GameMap, x: number, y: number): boolean {
  const feet = feetBox(x, y);
  const w = map.walk;
  if (feet.x < w.x || feet.y < w.y || feet.x + feet.w > w.x + w.w || feet.y + feet.h > w.y + w.h) return false;
  return !map.solids.some((s) => overlaps(feet, s));
}

describe.each(Object.values(maps))("$id layout", (map) => {
  it.each(map.interactables.map((i) => [i.id, i] as const))("%s can be reached", (_id, item) => {
    let ok = false;
    for (let dy = -item.radius; dy <= item.radius && !ok; dy++) {
      for (let dx = -item.radius; dx <= item.radius && !ok; dx++) {
        if (dx * dx + dy * dy <= (item.radius - 1) ** 2 && free(map, item.anchor.x + dx, item.anchor.y + dy)) ok = true;
      }
    }
    expect(ok).toBe(true);
  });
});

it("puts the hatch on open floor", () => {
  expect(maps.room.solids.some((s) => overlaps(s, HATCH))).toBe(false);
});

it("lands the cadet on free floor in the chamber", async () => {
  const { CHAMBER_START } = await import("./room");
  expect(free(maps.chamber, CHAMBER_START.x, CHAMBER_START.y)).toBe(true);
});

describe("sim", () => {
  it("bayer stays in [0, 1)", () => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const v = bayer(x, y);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("schedules window glitches 10 to 30 seconds apart", () => {
    for (const r of [0, 0.5, 0.999]) {
      const g = nextWindowGlitch(100, () => r);
      expect(g.start - 100).toBeGreaterThanOrEqual(10);
      expect(g.start - 100).toBeLessThanOrEqual(30);
      expect(g.duration).toBeLessThan(1);
    }
  });
});

describe.each(Object.values(maps))("$id interactables", (map) => {
  it("each has a verb, a name and click bounds on the map", () => {
    const ids = new Set<string>();
    for (const item of map.interactables) {
      expect(item.verb.length).toBeGreaterThan(3);
      expect(item.name.length).toBeGreaterThan(3);
      expect(item.bounds.x).toBeGreaterThanOrEqual(0);
      expect(item.bounds.y).toBeGreaterThanOrEqual(0);
      expect(item.bounds.x + item.bounds.w).toBeLessThanOrEqual(map.w);
      expect(item.bounds.y + item.bounds.h).toBeLessThanOrEqual(map.h);
      expect(ids.has(item.id)).toBe(false);
      ids.add(item.id);
    }
  });
});

it("gives the beanbag, the lamp and the window something to do", () => {
  const ids = maps.room.interactables.map((item) => item.id);
  expect(ids).toEqual(expect.arrayContaining(["beanbag", "lamp", "window", "partner-a", "partner-b"]));
});
