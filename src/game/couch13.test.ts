import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  arriveInChamber,
  AWAY_S,
  CAT_RESPAWN_S,
  catPlace,
  CHAMBER_LADDER_SPOT,
  EXIT_LEADS_TO,
  FOLLOW_UP_S,
  newCat,
  stepCat,
  stepChamberCat,
} from "./cat";
import { FAST_AFTER_S } from "./engine";
import {
  BAG_WALL_OVERLAP,
  BEANBAG_SOLID,
  BEANBAG_HOME,
  CHAMBER_WALK,
  couchMoves,
  FLOOR_TOP,
  placeBeanbag,
  pullTarget,
  pushStarts,
  sideOf,
  VENT,
  ventReady,
  WALK_BOUNDS,
  type BeanbagOffset,
} from "./room";
import { nextPetSound, PET_SOUNDS, RECIPES, type SoundName } from "./sound";

const src = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const engine = src("./engine.ts");
const game = src("./Game.tsx");

/** A tiny deterministic random source. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe("petting Pixel: pixel sounds", () => {
  it("has several purrs of different lengths and pitches, plus a meow and a chirp", () => {
    const purrs = PET_SOUNDS.filter((name) => name.startsWith("purr"));
    expect(purrs.length).toBeGreaterThanOrEqual(4);
    expect(PET_SOUNDS).toContain("meow");
    expect(PET_SOUNDS).toContain("chirp");
    for (const name of PET_SOUNDS) expect(RECIPES).toHaveProperty(name);
    const lengths = new Set(purrs.map((name) => Math.max(...(RECIPES[name].tones ?? []).map((tone) => tone.dur ?? 0))));
    expect(lengths.size).toBeGreaterThan(1);
  });

  it("never plays the same sound twice in a row, and uses them all", () => {
    const rand = seeded(7);
    let last: SoundName | null = null;
    const seen = new Set<SoundName>();
    for (let i = 0; i < 400; i++) {
      const next = nextPetSound(last, rand);
      expect(next).not.toBe(last);
      seen.add(next);
      last = next;
    }
    expect(seen.size).toBe(PET_SOUNDS.length);
  });

  it("picks a fresh one on each pet", () => {
    expect(game).toContain("nextPetSound(lastPet.current");
  });
});

describe("the beanbag: sit with A, push from an end, pull with B", () => {
  it("A only sits (the beanbag's verb), it is not a push", () => {
    expect(src("./room.ts")).toMatch(/verb: "Sit down"/);
  });

  it("pushes only when walked straight into, square on to one end", () => {
    placeBeanbag(null);
    const s = BEANBAG_SOLID;
    const midY = s.y + s.h - 2;
    // right end, walking left: pushes left
    expect(pushStarts(s.x + s.w + 6, midY, -1, 0)).toBe("left");
    // the same spot walking diagonally: no push
    expect(pushStarts(s.x + s.w + 6, midY, -1, -1)).toBeNull();
    // at a corner (feet hanging past the face): no push
    expect(pushStarts(s.x + s.w + 6, s.y - 1, -1, 0)).toBeNull();
    // a pixel or two off square still counts (the grab slides the feet in)
    expect(pushStarts(s.x + s.w + 6, s.y + 3, -1, 0)).toBe("left");
    // standing away from it: no push
    expect(pushStarts(s.x + s.w + 12, midY, -1, 0)).toBeNull();
    // bottom end, walking up: pushes up
    expect(pushStarts(s.x + s.w / 2, s.y + s.h + 5, 0, -1)).toBe("up");
  });

  it("knows which side the cadet is against, and pulls away from that side", () => {
    placeBeanbag(null);
    const s = BEANBAG_SOLID;
    const left = { x: s.x - 6, y: s.y + s.h - 2 };
    expect(sideOf(left.x, left.y)).toBe("left");
    const pulled = pullTarget(null, "left", left);
    expect(pulled).not.toBeNull();
    expect(pulled!.dx).toBeLessThan(0);
    expect(pulled!.dy).toBe(0);
  });

  it("speeds up after more than three seconds of pushing, with a sound", () => {
    expect(FAST_AFTER_S).toBe(3);
    expect(engine).toContain("onFastPush");
    expect(game).toContain('sound.play("push-fast")');
  });

  it("maps pull to Shift or B and an on-screen button", () => {
    expect(engine).toMatch(/"shift"/);
    expect(engine).toMatch(/"b"/);
    expect(game).toContain("touch-b");
    expect(game).toMatch(/hold Shift or B to pull/);
  });

  it("can never get stuck: from every reachable spot, at least one push or pull moves it", () => {
    const key = (o: BeanbagOffset) => `${o.dx},${o.dy}`;
    const start: BeanbagOffset = { dx: 0, dy: 0 };
    const seen = new Map<string, BeanbagOffset>([[key(start), start]]);
    const queue = [start];
    let reachedVent = false;
    for (let i = 0; i < queue.length; i++) {
      const at = queue[i]!;
      const moves = couchMoves(at);
      expect([key(at), moves.length > 0]).toEqual([key(at), true]);
      if (ventReady(at)) reachedVent = true;
      for (const next of moves) {
        if (seen.has(key(next))) continue;
        seen.set(key(next), next);
        queue.push(next);
      }
    }
    expect(seen.size).toBeGreaterThan(1000);
    expect(reachedVent).toBe(true);
    // corners included: pushed into the top-left and bottom-right corners it can still come out
    const xs = [...seen.values()].map((o) => o.dx);
    expect(Math.min(...xs)).toBeLessThan(-150);
    placeBeanbag(null);
  });
});

describe("the vent: high up, reached by standing on the beanbag", () => {
  it("is out of reach from the floor", () => {
    // the cadet's head top is ~21 px above the feet; the closest the feet get to the wall is WALK_BOUNDS.y + 4
    const highestHead = WALK_BOUNDS.y + 4 - 21;
    expect(VENT.y + VENT.h).toBeLessThan(highestHead - 8);
  });

  it("the beanbag stops on the floor in front of the wall, under the vent", () => {
    expect(BAG_WALL_OVERLAP).toBeGreaterThan(0);
    placeBeanbag({ dx: -192, dy: -200 });
    // never placed over the wall
    placeBeanbag({ dx: -192, dy: FLOOR_TOP - BAG_WALL_OVERLAP - BEANBAG_HOME.y });
    expect(BEANBAG_SOLID.y).toBe(FLOOR_TOP - BAG_WALL_OVERLAP);
    const centre = BEANBAG_SOLID.x + BEANBAG_SOLID.w / 2;
    expect(Math.abs(centre - (VENT.x + VENT.w / 2))).toBeLessThanOrEqual(4);
    placeBeanbag(null);
    expect(engine).toContain("drawWallContact(");
  });

  it("standing on it, the cadet's raised hands reach the vent", () => {
    // perched feet at bag top + 1; raised hands 27 px above the feet
    const bagTop = FLOOR_TOP - BAG_WALL_OVERLAP;
    const hands = bagTop + 1 - 27;
    expect(hands).toBeLessThanOrEqual(VENT.y + VENT.h);
    expect(hands).toBeGreaterThanOrEqual(VENT.y);
    expect(engine).toContain("y: o.y + 1");
    expect(engine).toContain("drawCadetReaching(");
  });

  it("interacting with the vent climbs the beanbag, then opens it", () => {
    expect(game).toContain("engine.climbCouch()");
    expect(game).toContain("onPerched");
    expect(engine).toContain("finishClimb");
  });
});

describe("Pixel goes where the exit leads, and always comes back", () => {
  it("each way out leads to its own place", () => {
    expect(EXIT_LEADS_TO).toEqual({ hatch: "chamber", vent: "duct", portal: "portal" });
    const cat = newCat();
    expect(catPlace(cat)).toBe("room");
    cat.pose = "gone";
    cat.exit = "hatch";
    expect(catPlace(cat)).toBe("chamber");
  });

  it("is on the ladder when the cadet follows it down, then wanders inside the chamber", () => {
    const cat = newCat();
    cat.pose = "gone";
    cat.exit = "hatch";
    arriveInChamber(cat);
    expect([cat.x, cat.y]).toEqual([CHAMBER_LADDER_SPOT.x, CHAMBER_LADDER_SPOT.y]);
    const rand = seeded(3);
    let left = false;
    for (let i = 0; i < 2000; i++) {
      stepChamberCat(cat, 1 / 30, { x: 80, y: 80 }, rand);
      if (cat.y > CHAMBER_LADDER_SPOT.y + 4) left = true;
      expect(cat.x).toBeGreaterThanOrEqual(CHAMBER_WALK.x - 2);
      expect(cat.x).toBeLessThanOrEqual(CHAMBER_WALK.x + CHAMBER_WALK.w);
      expect(cat.y).toBeLessThanOrEqual(CHAMBER_WALK.y + CHAMBER_WALK.h);
    }
    expect(left).toBe(true);
    expect(engine).toContain("stepChamberCat(");
    expect(engine).toContain("arriveInChamber(");
  });

  it("comes back after a short while, and within the hour whatever happens", () => {
    expect(CAT_RESPAWN_S).toBe(3600);
    expect(FOLLOW_UP_S).toBeLessThan(AWAY_S);
    const cat = newCat();
    cat.pose = "gone";
    cat.exit = "portal";
    cat.t = AWAY_S;
    stepCat(cat, 0.1, true, { fits: () => true, rand: seeded(1), player: { x: 0, y: 0 }, calm: false });
    expect(cat.pose).not.toBe("gone");
    expect(engine).toContain("CAT_RESPAWN_S");
    expect(engine).toContain("AWAY_S - FOLLOW_UP_S");
  });
});

describe("portal light: the cadet casts a shadow", () => {
  it("passes blockers to the halo and masks the light behind them", () => {
    expect(engine).toMatch(/drawPortalHalo\([^)]*[bB]lockers\)/);
    const art = src("./art-extra.ts");
    expect(art).toMatch(/export function drawPortalHalo\(ctx: Ctx, t: number, still: boolean, blockers/);
  });
});
