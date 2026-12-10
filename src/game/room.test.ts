import { describe, expect, it } from "vitest";
import { BEANBAG_ITEM, BEANBAG_PUSH, BEANBAG_SOLID, canPlaceBeanbag, feetBox, HATCH, HOLE_ITEM, HOLE_SOLID, maps, overlaps, placeBeanbag, type GameMap } from "./room";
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

describe("the beanbag and the hole", () => {
  const shoves = Object.entries(BEANBAG_PUSH);
  const reachable = (item: { anchor: { x: number; y: number }; radius: number }) => {
    for (let dy = -item.radius; dy <= item.radius; dy++) {
      for (let dx = -item.radius; dx <= item.radius; dx++) {
        if (dx * dx + dy * dy <= (item.radius - 1) ** 2 && free(maps.room, item.anchor.x + dx, item.anchor.y + dy)) return true;
      }
    }
    return false;
  };

  it("starts at home with no hole", () => {
    placeBeanbag(null);
    expect(maps.room.solids).not.toContain(HOLE_SOLID);
    expect(maps.room.interactables).not.toContain(HOLE_ITEM);
  });

  it.each(shoves)("can be shoved %s, leaving a solid hole you can still look at", (_name, offset) => {
    expect(canPlaceBeanbag(offset)).toBe(true);
    placeBeanbag(offset);
    expect(maps.room.solids).toContain(HOLE_SOLID);
    expect(maps.room.interactables).toContain(HOLE_ITEM);
    expect(overlaps(BEANBAG_SOLID, HOLE_SOLID)).toBe(false);
    expect(reachable(BEANBAG_ITEM)).toBe(true);
    expect(reachable(HOLE_ITEM)).toBe(true);
    // nothing else was pushed into
    expect(maps.room.solids.filter((solid) => solid !== BEANBAG_SOLID && solid !== HOLE_SOLID).some((solid) => overlaps(BEANBAG_SOLID, solid))).toBe(false);
    placeBeanbag(null);
  });

  it("puts everything back when reset, however often it was shoved", () => {
    placeBeanbag(BEANBAG_PUSH.left);
    placeBeanbag(BEANBAG_PUSH.up);
    placeBeanbag(null);
    expect(maps.room.solids.filter((solid) => solid === HOLE_SOLID)).toHaveLength(0);
    expect(maps.room.interactables.filter((item) => item === HOLE_ITEM)).toHaveLength(0);
    expect(BEANBAG_SOLID.x).toBe(274);
    expect(BEANBAG_SOLID.y).toBe(128);
  });

  it("refuses a shove that would leave the floor", () => {
    expect(canPlaceBeanbag({ dx: 400, dy: 0 })).toBe(false);
    expect(canPlaceBeanbag({ dx: 0, dy: -400 })).toBe(false);
  });
});
