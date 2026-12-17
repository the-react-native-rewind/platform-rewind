import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { allowed, MASTER_GAIN, readMuted, RECIPES, SOUND_KEY, writeMuted, type SoundName } from "./sound";
import { AWAY_S, CAT_EXITS, FRENZY_S, newCat, pickExit, spookCat, stepCat, type CatWorld } from "./cat";
import { GLOW_SOURCES, MACHINE_MAX_STRENGTH, drawMachinePools, drawScreenHalos } from "./glow";
import { moonPhase, STILL_FLASH, WEIRD_AFTER_MS, WEIRD_LINE } from "./telescopeMoon";
import {
  BEANBAG_SOLID,
  BOARD_PATH,
  BAG_WALL_OVERLAP,
  FLOOR_TOP,
  INTRO_TO,
  WALK_BOUNDS,
  beanbagFlush,
  canPlaceBeanbag,
  feetBox,
  grabHolds,
  interactables,
  maps,
  overlaps,
  placeBeanbag,
  pushTarget,
  ventReady,
  type BeanbagOffset,
} from "./room";
import { parseBeanbag } from "./store";

const src = (file: string) => readFileSync(join(__dirname, file), "utf8");

function fakeStore(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
}

describe("sound", () => {
  it("is on by default and remembers being muted", () => {
    const store = fakeStore();
    expect(readMuted(store)).toBe(false);
    writeMuted(store, true);
    expect(store.data.get(SOUND_KEY)).toBe("muted");
    expect(readMuted(store)).toBe(true);
    writeMuted(store, false);
    expect(readMuted(store)).toBe(false);
  });

  it("survives storage that throws or is missing", () => {
    const broken = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } };
    expect(readMuted(broken)).toBe(false);
    expect(() => writeMuted(broken, true)).not.toThrow();
    expect(readMuted(null)).toBe(false);
  });

  it("throttles fast repeats like typing, but not one-off sounds", () => {
    const last = new Map<SoundName, number>();
    expect(allowed("type", 0, last)).toBe(true);
    expect(allowed("type", 10, last)).toBe(false);
    expect(allowed("type", 60, last)).toBe(true);
    expect(allowed("portal", 0, last)).toBe(true);
    expect(allowed("portal", 1, last)).toBe(true);
  });

  it("stays quiet: a low master level and no single voice louder than it should be", () => {
    expect(MASTER_GAIN).toBeLessThanOrEqual(0.2);
    for (const recipe of Object.values(RECIPES)) {
      for (const tone of recipe.tones ?? []) expect(tone.gain).toBeLessThanOrEqual(1);
      for (const noise of recipe.noise ?? []) expect(noise.gain).toBeLessThanOrEqual(1);
    }
  });

  it("has a recipe for every sound the room and terminal play", () => {
    const played = new Set<string>();
    for (const file of ["Game.tsx", "Terminal.tsx", "Goodbye.tsx", "TapeDeck.tsx", "TelescopeMoon.tsx"]) {
      for (const m of src(file).matchAll(/sound\.play\("([a-z-]+)"/g)) played.add(m[1]!);
    }
    expect(played.size).toBeGreaterThan(15);
    for (const name of played) expect(RECIPES).toHaveProperty(name);
  });

  it("puts a keyboard-reachable mute toggle in the terminal and the room", () => {
    const toggle = src("SoundToggle.tsx");
    expect(toggle).toContain("<button");
    expect(toggle).toContain("aria-pressed");
    expect(src("Terminal.tsx")).toContain("<SoundToggle");
    expect(src("Game.tsx").match(/<SoundToggle/g)?.length).toBeGreaterThanOrEqual(2);
  });
});

describe("Pixel at night", () => {
  const world = (rand = () => 0.5): CatWorld => ({ fits: () => true, rand, player: { x: 0, y: 0 }, calm: false });

  it("picks one of the open exits at random, or none", () => {
    expect(pickExit([], Math.random)).toBeNull();
    expect(pickExit(["vent"], () => 0.99)).toBe("vent");
    expect(pickExit(["portal", "hatch", "vent"], () => 0)).toBe("portal");
    expect(pickExit(["portal", "hatch", "vent"], () => 0.5)).toBe("hatch");
    expect(pickExit(["portal", "hatch", "vent"], () => 0.999)).toBe("vent");
    const counts = { portal: 0, hatch: 0, vent: 0 };
    for (let i = 0; i < 300; i++) counts[pickExit(["portal", "hatch", "vent"], Math.random)!]++;
    for (const n of Object.values(counts)) expect(n).toBeGreaterThan(50);
  });

  it("gets the zoomies, runs out through the exit, and comes back later", () => {
    const cat = newCat();
    spookCat(cat, "hatch", false);
    let t = 0;
    while (cat.pose !== "gone" && t < 20) {
      stepCat(cat, 1 / 30, true, world());
      t += 1 / 30;
    }
    expect(cat.pose).toBe("gone");
    expect(t).toBeGreaterThan(FRENZY_S);
    expect(Math.abs(cat.x - CAT_EXITS.hatch.out.x)).toBeLessThan(1);
    // still dark: away for a while, then back
    for (let i = 0; i < Math.ceil((AWAY_S - 1) * 30); i++) stepCat(cat, 1 / 30, true, world());
    expect(cat.pose).toBe("gone");
    for (let i = 0; i < 60; i++) stepCat(cat, 1 / 30, true, world());
    expect(cat.pose).not.toBe("gone");
  });

  it("comes straight back when the light goes on", () => {
    const cat = newCat();
    spookCat(cat, "vent", false);
    for (let i = 0; i < 30 * 8 && cat.pose !== "gone"; i++) stepCat(cat, 1 / 30, true, world());
    expect(cat.pose).toBe("gone");
    stepCat(cat, 1 / 30, false, world());
    expect(cat.pose).not.toBe("gone");
  });

  it("with no way out, goes crazy in the room and settles", () => {
    const cat = newCat();
    spookCat(cat, null, false);
    for (let i = 0; i < 30 * 6; i++) stepCat(cat, 1 / 30, true, world(Math.random));
    expect(cat.pose).not.toBe("gone");
    expect(cat.frenzy).toBe(0);
  });
});

describe("machines glow in the dark", () => {
  it("covers every lit machine, each dimmer than the open portal", () => {
    const ids = GLOW_SOURCES.map((s) => s.id);
    for (const id of ["rig", "tar", "trnr", "partner-a", "partner-b", "vcr"]) expect(ids).toContain(id);
    expect(MACHINE_MAX_STRENGTH).toBeGreaterThan(0);
    expect(MACHINE_MAX_STRENGTH).toBeLessThan(1);
    for (const s of GLOW_SOURCES) expect(s.lit.length).toBeGreaterThan(0);
  });

  it("draws pools and halos in square pixels, at night only", () => {
    const calls: number[][] = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (target, key) => (key === "fillRect" ? (...a: number[]) => void calls.push(a) : key in target ? target[key as string] : () => undefined),
      set: (target, key, value) => ((target[key as string] = value), true),
    }) as unknown as CanvasRenderingContext2D;
    drawMachinePools(ctx, 0, true);
    drawScreenHalos(ctx, 0, true);
    expect(calls.length).toBeGreaterThan(50);
    for (const c of calls) for (const n of c) expect(Number.isInteger(n)).toBe(true);
    const engine = src("engine.ts");
    expect(engine).toMatch(/if \(night\)[\s\S]{0,400}drawMachinePools/);
    expect(engine).toContain("drawScreenHalos");
  });
});

describe("the Moon through the telescope", () => {
  it("is just the Moon for ten seconds, then glitches once, then says so", () => {
    expect(WEIRD_AFTER_MS).toBe(10_000);
    expect(moonPhase(0, STILL_FLASH)).toBe("watch");
    expect(moonPhase(9_999, STILL_FLASH)).toBe("watch");
    expect(moonPhase(10_100, STILL_FLASH)).toBe("glitch");
    expect(moonPhase(10_400, STILL_FLASH)).toBe("after");
    expect(STILL_FLASH[0]![1] - STILL_FLASH[0]![0]).toBe(370);
    expect(WEIRD_LINE).toBe("Whoa… that was weird.");
    expect(src("TelescopeMoon.tsx")).toContain("drawMoonAlien");
  });
});

describe("pushing the couch: the grip", () => {
  it("holds while the input keeps leaning the same way", () => {
    expect(grabHolds("left", -1, 0)).toBe(true);
    expect(grabHolds("left", -0.7, 0.7)).toBe(true); // a diagonal still pushing left
    expect(grabHolds("up", 0, -1)).toBe(true);
    expect(grabHolds("up", 0, 0)).toBe(true); // keys up: still holding on
  });

  it("lets go only on a clearly different direction", () => {
    expect(grabHolds("left", 1, 0)).toBe(false); // opposite
    expect(grabHolds("left", 0, 1)).toBe(false); // straight across
    expect(grabHolds("left", 0, -1)).toBe(false);
    expect(grabHolds("down", 0, -1)).toBe(false);
    expect(grabHolds("right", -0.2, 1)).toBe(false);
  });

  it("is wired into the engine so the cadet moves with the beanbag", () => {
    const engine = src("engine.ts");
    expect(engine).toContain("grabHolds(this.grab.dir, dx, dy)");
    expect(engine).toContain("base.x + this.grab.ox");
    expect(engine).toContain("const len = this.grab ? 0 : Math.hypot(dx, dy)");
  });
});

describe("pushing the couch: up against the wall", () => {
  function shove(from: BeanbagOffset, dir: "up" | "down" | "left" | "right", times = 40): BeanbagOffset {
    let at = from;
    for (let i = 0; i < times; i++) {
      const next = pushTarget(at, dir);
      if (!next) break;
      at = next;
    }
    return at;
  }

  it("ends flush with the wall under the vent, no gap", () => {
    const at = shove({ dx: -192, dy: 0 }, "up");
    // its back on the floor right in front of the skirting: the wall line plus overlapping the skirting
    expect(124 + at.dy).toBe(FLOOR_TOP - BAG_WALL_OVERLAP);
    expect(pushTarget(at, "up")).toBeNull();
    expect(ventReady(at)).toBe(true);
    expect(beanbagFlush(at)).toBe(true);
    expect(parseBeanbag(at)).toEqual(at); // and stays there after a reload
  });

  it("goes flush against furniture too, never into it", () => {
    const at = shove({ dx: 0, dy: 0 }, "right");
    expect(canPlaceBeanbag(at)).toBe(true);
    expect(canPlaceBeanbag({ dx: at.dx + 1, dy: at.dy })).toBe(false);
  });

  it("never blocks the way to the corkboard", () => {
    const board = interactables.find((item) => item.id === "corkboard")!;
    const reach = (): boolean => {
      const step = 2;
      const key = (x: number, y: number) => `${x},${y}`;
      const start = { x: Math.round(INTRO_TO.x), y: Math.round(INTRO_TO.y) };
      const seen = new Set([key(start.x, start.y)]);
      const queue = [start];
      const free = (x: number, y: number) => {
        const f = feetBox(x, y);
        const w = WALK_BOUNDS;
        if (f.x < w.x || f.y < w.y || f.x + f.w > w.x + w.w || f.y + f.h > w.y + w.h) return false;
        return !maps.room.solids.some((s) => overlaps(f, s));
      };
      while (queue.length) {
        const at = queue.shift()!;
        if (Math.hypot(at.x - board.anchor.x, at.y - board.anchor.y) < board.radius - 2) return true;
        for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]] as const) {
          const n = { x: at.x + dx, y: at.y + dy };
          if (seen.has(key(n.x, n.y)) || !free(n.x, n.y)) continue;
          seen.add(key(n.x, n.y));
          queue.push(n);
        }
      }
      return false;
    };
    expect(reach()).toBe(true);
    for (let dx = -216; dx <= -160; dx += 8) {
      const at = shove({ dx, dy: -40 }, "up");
      if (!canPlaceBeanbag(at)) continue;
      placeBeanbag(at);
      expect(overlaps(BEANBAG_SOLID, BOARD_PATH)).toBe(false);
      expect([dx, at.dy, reach()]).toEqual([dx, at.dy, true]);
    }
    placeBeanbag(null);
  });
});

describe("the smaller TV and the carpet", () => {
  it("gives the tape deck less floor than before (64 x 66), and keeps the lane to the board", () => {
    const deck = maps.room.solids.find((solid) => solid.x === 6 && solid.y === 62)!;
    expect(deck.w * deck.h).toBeLessThan(64 * 66);
    expect(BOARD_PATH.x).toBe(deck.x + deck.w);
    const art = src("art.ts");
    expect(art).toContain("r(ctx, mx, my, 34, 29,");
  });

  it("has one alien on the rug, the eye-patch one, and no newsletter patches", () => {
    const art = src("art.ts");
    const rug = art.slice(art.indexOf("export function drawRug"), art.indexOf("export function drawCables"));
    expect(rug).toContain("eye patch");
    expect(rug).not.toContain("const patch =");
    expect(rug.match(/const ALIEN = \[/g)?.length).toBe(1);
    expect(rug).toMatch(/"\.\.KGGEEEEGGGPpPPPGSK\.\."/);
  });
});

describe("sound and reduced motion", () => {
  it("drops the hum and the footsteps when motion is reduced", () => {
    const game = src("Game.tsx");
    expect(game).toContain('sound.setHum(phase === "room" && !still)');
    expect(game).toMatch(/if \(!engineRef\.current\?\.reducedMotion\) sound\.play\("step"/);
  });
});
