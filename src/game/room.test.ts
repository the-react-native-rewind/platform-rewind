import { describe, expect, it } from "vitest";
import { BEANBAG_ITEM, BEANBAG_PUSH, BEANBAG_SOLID, BRIDGE_BAND, BRIDGE_GAP, ELEVATOR_DISPLAY, ELEVATOR_EXIT_SILL, ELEVATOR_KEYS, ELEVATOR_PAD, ELEVATOR_RETURN, ELEVATOR_SILL, ELEVATOR_START, ELEVATOR_WALK, ELEVATOR_WALL_H, ELEVATOR_W, ELEVATOR_H, FLOOR_DOOR_SILLS, FLOOR_STARTS, HATCH, HOLE_ITEM, HOLE_SOLID, canPlaceBeanbag, destinationForCode, elevatorKeyAt, feetAllowed, feetBox, maps, overlaps, placeBeanbag, stayNoteForCode, type GameMap, type MapId, type Rect } from "./room";
import { activeFlash, ALIEN_FLICKER, alienFlashes, bayer, nextWindowGlitch } from "./sim";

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

it("lands inside the elevator, and back outside it, on open floor", () => {
  expect(feetAllowed(maps.elevator, ELEVATOR_START.x, ELEVATOR_START.y)).toBe(true);
  expect(overlaps(feetBox(ELEVATOR_START.x, ELEVATOR_START.y), ELEVATOR_EXIT_SILL)).toBe(false);
  expect(feetAllowed(maps.room, ELEVATOR_RETURN.x, ELEVATOR_RETURN.y)).toBe(true);
  expect(overlaps(feetBox(ELEVATOR_RETURN.x, ELEVATOR_RETURN.y), ELEVATOR_SILL)).toBe(false);
});

it("lets the cadet step through the right-hand elevator and not through the wall beside it", () => {
  expect(feetAllowed(maps.room, 372, 74)).toBe(true);
  expect(overlaps(feetBox(372, 74), ELEVATOR_SILL)).toBe(true);
  expect(feetAllowed(maps.room, 368, 78)).toBe(true);
  expect(overlaps(feetBox(368, 78), ELEVATOR_SILL)).toBe(true);
  expect(feetAllowed(maps.room, 372, 110)).toBe(false);
  expect(feetAllowed(maps.room, 40, 216)).toBe(false);
  expect(feetAllowed(maps.elevator, 88, 150)).toBe(true);
  expect(overlaps(feetBox(88, 150), ELEVATOR_EXIT_SILL)).toBe(true);
  expect(feetAllowed(maps.elevator, 20, 150)).toBe(false);
});

it("wires the era floors to their year codes, and everything else to nowhere", () => {
  expect(destinationForCode("2015")).toBe("floor2015");
  expect(destinationForCode("2018")).toBe("floor2018");
  expect(destinationForCode("2024")).toBe("floor2024");
  expect(destinationForCode("0076")).toBe("floor2024");
  expect(destinationForCode("2013")).toBe("room");
  for (const code of ["", "0", "1", "42", "724", "0000", "9999", "2016", "2023", "room", "chamber"]) {
    expect(destinationForCode(code)).toBeNull();
  }
});

it("answers the codes that go nowhere in character", () => {
  for (const code of ["10", "100", "0100"]) expect(stayNoteForCode(code).readout).toBe("SOON");
  expect(stayNoteForCode("0100").line).toMatch(/horizon/i);
  expect(stayNoteForCode("0256").line).toMatch(/render error/i);
  expect(stayNoteForCode("1985").readout).toBe("OLD");
  expect(stayNoteForCode("1985").line).toMatch(/too old/i);
  expect(stayNoteForCode("4242").readout).toBe("STAY");
  expect(stayNoteForCode("9999").line).toBe("The car stays put.");
});

it("starts each era floor beside its door mat, and the mat can be stepped on", () => {
  for (const [id, sill] of Object.entries(FLOOR_DOOR_SILLS) as [MapId, Rect][]) {
    const map = maps[id];
    const start = FLOOR_STARTS[id];
    expect(start).toBeTruthy();
    if (!start || !sill) continue;
    // The cadet arrives on free floor, clear of the mat, so the ride back never loops.
    expect(feetAllowed(map, start.x, start.y)).toBe(true);
    expect(overlaps(feetBox(start.x, start.y), sill)).toBe(false);
    // Walking up from the start reaches the mat.
    let reaches = false;
    for (let y = map.walk.y; y <= start.y && !reaches; y++) {
      if (feetAllowed(map, start.x, y) && overlaps(feetBox(start.x, y), sill)) reaches = true;
    }
    expect(reaches).toBe(true);
  }
});

it("crosses the bridge deck only over the planks", () => {
  const map = maps.floor2015;
  const midGap = BRIDGE_GAP.x + BRIDGE_GAP.w / 2;
  const bandY = BRIDGE_BAND.y + BRIDGE_BAND.h / 2 + 2;
  expect(feetAllowed(map, midGap, bandY)).toBe(true);
  expect(feetAllowed(map, midGap, 56)).toBe(false);
  expect(feetAllowed(map, midGap, 98)).toBe(false);
});

it("mounts a little pad on the car wall and leaves the middle clear", () => {
  expect(ELEVATOR_PAD.w).toBeLessThanOrEqual(36);
  expect(ELEVATOR_PAD.h).toBeLessThanOrEqual(64);
  expect(ELEVATOR_PAD.x + ELEVATOR_PAD.w).toBeLessThan(50);
  expect(ELEVATOR_PAD.y + ELEVATOR_PAD.h).toBeLessThan(ELEVATOR_WALL_H);
  expect(ELEVATOR_PAD.y + ELEVATOR_PAD.h).toBeLessThan(ELEVATOR_WALK.y);
  expect(ELEVATOR_DISPLAY.y).toBeGreaterThanOrEqual(ELEVATOR_PAD.y);
  expect(ELEVATOR_DISPLAY.y + ELEVATOR_DISPLAY.h).toBeLessThanOrEqual(ELEVATOR_PAD.y + ELEVATOR_PAD.h);
  expect(ELEVATOR_KEYS.every((key) => key.bounds.y >= ELEVATOR_PAD.y && key.bounds.y + key.bounds.h <= ELEVATOR_PAD.y + ELEVATOR_PAD.h)).toBe(true);
  expect(ELEVATOR_KEYS.every((key) => key.bounds.y + key.bounds.h < ELEVATOR_WALL_H)).toBe(true);
  expect(overlaps(feetBox(ELEVATOR_START.x, ELEVATOR_START.y), ELEVATOR_PAD)).toBe(false);
  expect(maps.room.solids.some((solid) => overlaps(solid, { x: 350, y: 64, w: 24, h: 24 }))).toBe(false);
});

it("puts every elevator key on the car", () => {
  const ids = ELEVATOR_KEYS.map((key) => key.id);
  expect(ids).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "call"]);
  for (const key of ELEVATOR_KEYS) {
    expect(key.bounds.x).toBeGreaterThanOrEqual(0);
    expect(key.bounds.y).toBeGreaterThanOrEqual(0);
    expect(key.bounds.x + key.bounds.w).toBeLessThanOrEqual(ELEVATOR_W);
    expect(key.bounds.y + key.bounds.h).toBeLessThanOrEqual(ELEVATOR_H);
    expect(elevatorKeyAt(key.bounds.x + 1, key.bounds.y + 1)).toBe(key.id);
  }
  expect(elevatorKeyAt(0, 0)).toBeNull();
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

it("keeps the archive shelf in the chamber, on the back wall above the floor", () => {
  const shelf = maps.chamber.interactables.find((item) => item.id === "shelf");
  expect(shelf).toBeDefined();
  // The shelf hangs on the wall: its artwork ends before the walkable floor starts.
  expect(shelf!.bounds.y + shelf!.bounds.h).toBeLessThanOrEqual(maps.chamber.walk.y);
  // It does not overlap the ladder's click bounds.
  const ladder = maps.chamber.interactables.find((item) => item.id === "ladder")!;
  expect(overlaps(shelf!.bounds, ladder.bounds)).toBe(false);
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
    expect(BEANBAG_SOLID.y).toBe(124);
  });

  it("can be walked into from the side anywhere level with the artwork, not only at its base", () => {
    placeBeanbag(null);
    // the artwork spans y 124..144; a cadet whose feet are level with it must touch it from the side
    for (let y = 127; y <= 145; y++) {
      expect(overlaps(feetBox(BEANBAG_SOLID.x - 4, y), BEANBAG_SOLID)).toBe(true);
      expect(overlaps(feetBox(BEANBAG_SOLID.x + BEANBAG_SOLID.w + 4, y), BEANBAG_SOLID)).toBe(true);
    }
  });

  it("refuses a shove that would leave the floor", () => {
    expect(canPlaceBeanbag({ dx: 400, dy: 0 })).toBe(false);
    expect(canPlaceBeanbag({ dx: 0, dy: -400 })).toBe(false);
  });
});

describe("the Moon flicker (green Moon, one or two eyes)", () => {
  // A cheap seeded generator, so the sweep is the same every run.
  const seeded = (seed: number) => () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  it("flashes two or three times, 50 to 120 ms each, and is over in well under a second", () => {
    for (let seed = 1; seed < 400; seed++) {
      const flashes = alienFlashes(seeded(seed));
      expect(flashes.length).toBeGreaterThanOrEqual(2);
      expect(flashes.length).toBeLessThanOrEqual(3);
      let last = -1;
      for (const [from, to] of flashes) {
        expect(to - from).toBeGreaterThanOrEqual(50);
        expect(to - from).toBeLessThanOrEqual(120);
        expect(from).toBeGreaterThan(last); // a real gap between flashes
        last = to;
      }
      expect(last).toBeLessThan(1000);
    }
    // The worst case allowed by the ranges is still under a second.
    const f = ALIEN_FLICKER;
    expect(f.first[1] + f.gap[1] + f.main[1] + f.gap[1] + f.last[1]).toBeLessThan(1000);
  });

  it("schedules the flicker with a duration that matches its last flash", () => {
    let seen = 0;
    for (let seed = 1; seed < 200; seed++) {
      const g = nextWindowGlitch(0, seeded(seed));
      expect(g.duration).toBeLessThan(1);
      if (g.kind !== "alien") continue;
      seen++;
      const end = g.flashes?.[g.flashes.length - 1]?.[1] ?? 0;
      expect(g.duration * 1000).toBe(end);
      expect(activeFlash(g.flashes ?? [], end)).toBe(-1);
      expect(activeFlash(g.flashes ?? [], g.flashes?.[1]?.[0] ?? 0)).toBe(1);
    }
    expect(seen).toBeGreaterThan(100);
  });

  it("opens one or two eyes, and both counts happen", () => {
    const counts = new Set<number>();
    for (let seed = 1; seed < 200; seed++) {
      const g = nextWindowGlitch(0, seeded(seed));
      if (g.kind !== "alien") continue;
      expect([1, 2]).toContain(g.eyes);
      counts.add(g.eyes ?? 0);
    }
    expect([...counts].sort()).toEqual([1, 2]);
  });
});
