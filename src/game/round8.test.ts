import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { atHome, newCat, stepCat, CAT_ROAM, type CatPose, type CatWorld } from "./cat";
import { textWidth } from "./font";
import { MARQUEE_WIDTH, TAR_MARQUEE, TRNR_MARQUEE } from "./labels";
import {
  BEANBAG_PUSH,
  BEANBAG_SOLID,
  CAT_HOME,
  CAT_SOLID,
  canPlaceBeanbag,
  feetBox,
  HATCH,
  HOLE_RECT,
  LAMP_BASE,
  maps,
  overlaps,
  placeBeanbag,
  pushedFrom,
  ventReady,
  VENT,
  VENT_ITEM,
  WALK_BOUNDS,
  type BeanbagOffset,
} from "./room";
import { parseBeanbag } from "./store";
import { WELCOME } from "../lib/mothership/welcome";
import { NEWSLETTER_OPTIONS } from "./quickSignup";

const src = (name: string) => readFileSync(new URL(name, import.meta.url), "utf8");

describe("cabinet names", () => {
  it("are at most two lines, and every line fits the marquee", () => {
    for (const lines of [TRNR_MARQUEE, TAR_MARQUEE]) {
      expect(lines.length).toBeLessThanOrEqual(2);
      for (const line of lines) expect(textWidth(line)).toBeLessThanOrEqual(MARQUEE_WIDTH);
    }
    expect(TRNR_MARQUEE).toEqual(["THE RN", "REWIND"]);
    expect(TAR_MARQUEE[1]).toBe("REWIND");
  });

  it("is what the cabinets are drawn with, and the drawing keeps to two lines", () => {
    const art = src("./art.ts");
    expect(art).toContain("[...TRNR_MARQUEE]");
    expect(art).toContain("[...TAR_MARQUEE]");
    expect(art).toContain("label.slice(0, 2)");
  });
});

describe("pushing the couch (the beanbag) around", () => {
  const key = (o: BeanbagOffset) => `${o.dx},${o.dy}`;
  /** Every offset the beanbag can be pushed to from home, one grid step at a time (a breadth-first walk). */
  function reachable(): Map<string, BeanbagOffset> {
    const seen = new Map<string, BeanbagOffset>([[key({ dx: 0, dy: 0 }), { dx: 0, dy: 0 }]]);
    const queue: BeanbagOffset[] = [{ dx: 0, dy: 0 }];
    while (queue.length) {
      const at = queue.shift()!;
      for (const dir of Object.keys(BEANBAG_PUSH) as (keyof typeof BEANBAG_PUSH)[]) {
        const next = pushedFrom(at, dir);
        if (seen.has(key(next)) || !canPlaceBeanbag(next)) continue;
        seen.set(key(next), next);
        queue.push(next);
      }
    }
    return seen;
  }

  it("goes one grid step in each of the four directions", () => {
    expect(pushedFrom(null, "left")).toEqual({ dx: -8, dy: 0 });
    expect(pushedFrom({ dx: -8, dy: 0 }, "up")).toEqual({ dx: -8, dy: -8 });
    expect(pushedFrom({ dx: 8, dy: 8 }, "right")).toEqual({ dx: 16, dy: 8 });
    expect(pushedFrom({ dx: 8, dy: 8 }, "down")).toEqual({ dx: 8, dy: 16 });
  });

  it("can be pushed all four ways from a spot with room around it", () => {
    const open = { dx: -96, dy: -24 };
    expect(canPlaceBeanbag(open)).toBe(true);
    for (const dir of ["left", "right", "up", "down"] as const) expect(canPlaceBeanbag(pushedFrom(open, dir))).toBe(true);
  });

  it("cannot go through walls or other solid things", () => {
    expect(canPlaceBeanbag({ dx: 0, dy: -88 })).toBe(false); // into the rig console and the wall
    expect(canPlaceBeanbag({ dx: -300, dy: 0 })).toBe(false); // into the tape deck and out of the room
    expect(canPlaceBeanbag({ dx: 0, dy: 64 })).toBe(false); // into the crate
    for (const spot of reachable().values()) {
      placeBeanbag(spot);
      expect(maps.room.solids.filter((solid) => solid !== BEANBAG_SOLID).some((solid) => solid !== CAT_SOLID && overlaps(BEANBAG_SOLID, solid))).toBe(false);
      expect(overlaps(BEANBAG_SOLID, HATCH)).toBe(false);
    }
    placeBeanbag(null);
  });

  it("can be pushed all the way to the top-left corner under the vent", () => {
    const spots = [...reachable().values()];
    expect(spots.some((spot) => ventReady(spot))).toBe(true);
  });

  it("is saved on the grid, and a save from before the grid is snapped onto it", () => {
    expect(parseBeanbag({ dx: -192, dy: -64 })).toEqual({ dx: -192, dy: -64 });
    expect(parseBeanbag({ dx: -28, dy: 0 })).toEqual({ dx: -24, dy: 0 });
    expect(parseBeanbag({ dx: 4000, dy: 0 })).toBeNull();
    expect(parseBeanbag("left")).toBeNull();
    expect(parseBeanbag(null)).toBeNull();
  });
});

describe("the lamp, the vent and the way out", () => {
  it("keeps the vent shut until the beanbag is up against the wall under it", () => {
    expect(ventReady(null)).toBe(false);
    expect(ventReady({ dx: 0, dy: 0 })).toBe(false);
    expect(ventReady({ dx: -192, dy: -32 })).toBe(false); // right place, not up to the wall yet
    expect(ventReady({ dx: -40, dy: -64 })).toBe(false); // up the wall, but nowhere near the vent
    expect(ventReady({ dx: -192, dy: -64 })).toBe(true);
    expect(ventReady({ dx: -200, dy: -64 })).toBe(true);
  });

  it("changes what the vent offers, and where it is reached from, as the beanbag arrives", () => {
    placeBeanbag(null);
    expect(VENT_ITEM.verb).toMatch(/look/i);
    placeBeanbag({ dx: -192, dy: -64 });
    expect(VENT_ITEM.verb).toMatch(/open the vent/i);
    // the anchor is a spot the cadet can really stand on
    const feet = feetBox(VENT_ITEM.anchor.x, VENT_ITEM.anchor.y);
    expect(maps.room.solids.some((solid) => overlaps(feet, solid))).toBe(false);
    expect(feet.x).toBeGreaterThanOrEqual(WALK_BOUNDS.x);
    placeBeanbag(null);
  });

  it("puts the vent on the wall above the corner and the lamp clear of the beanbag's path", () => {
    expect(VENT.y + VENT.h).toBeLessThan(48);
    placeBeanbag({ dx: -192, dy: -64 });
    expect(overlaps(BEANBAG_SOLID, LAMP_BASE)).toBe(false);
    expect(BEANBAG_SOLID.x + BEANBAG_SOLID.w / 2).toBeGreaterThan(VENT.x);
    expect(BEANBAG_SOLID.x + BEANBAG_SOLID.w / 2).toBeLessThan(VENT.x + VENT.w);
    placeBeanbag(null);
  });

  it("has a gap between the tape deck and the lamp wide enough for the beanbag", () => {
    const deck = maps.room.solids.find((solid) => solid.x === 6 && solid.y === 62)!;
    expect(LAMP_BASE.x - (deck.x + deck.w)).toBeGreaterThanOrEqual(BEANBAG_SOLID.w);
  });

  it("wires the vent to the exit scene, remembered in the save", () => {
    const game = src("./Game.tsx");
    expect(game).toContain('id === "vent"');
    expect(game).toContain("engine.ventReady");
    expect(game).toContain('setPanel("vent-exit")');
    expect(src("./store.ts")).toContain("vent: boolean");
  });
});

describe("Pixel the cat after dark", () => {
  // mulberry32: a small seeded generator, so every run plays the same night
  const seeded = (seed: number) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const otherSolids = () => maps.room.solids.filter((solid) => solid !== CAT_SOLID);
  const world = (rand: () => number, calm = false): CatWorld => ({
    fits: (x, y) => {
      const foot = { x: x + 2, y: y + 2, w: 18, h: 6 };
      const b = WALK_BOUNDS;
      if (foot.x < b.x || foot.y < b.y || foot.x + foot.w > b.x + b.w || foot.y + foot.h > b.y + b.h) return false;
      if (overlaps(foot, HATCH) || overlaps(foot, HOLE_RECT)) return false;
      return !otherSolids().some((solid) => overlaps(foot, solid));
    },
    rand,
    player: { x: 192, y: 92 },
    calm,
  });

  it("sleeps in a loaf by day and stays put", () => {
    const cat = newCat();
    const w = world(seeded(1));
    for (let i = 0; i < 600; i++) stepCat(cat, 0.05, false, w);
    expect(cat.pose).toBe("loaf");
    expect(atHome(cat)).toBe(true);
  });

  it("wakes with the light off, and walks, zooms, hops, spins, sits and stares, never into furniture", () => {
    const cat = newCat();
    const w = world(seeded(7));
    const poses = new Set<CatPose>();
    let moved = 0;
    for (let i = 0; i < 20 * 120; i++) {
      const before = { x: cat.x, y: cat.y };
      stepCat(cat, 0.05, true, w);
      poses.add(cat.pose);
      moved += Math.hypot(cat.x - before.x, cat.y - before.y);
      if (!w.fits(cat.x, cat.y)) throw new Error(`step ${i} ${cat.pose} at ${cat.x},${cat.y}`);
      expect(cat.x).toBeGreaterThanOrEqual(CAT_ROAM.x0 - 1);
    }
    expect(moved).toBeGreaterThan(300);
    expect([...poses].sort()).toEqual(expect.arrayContaining(["hop", "spin", "stare", "walk", "zoom"]));
    expect(poses.has("loaf")).toBe(false);
  });

  it("goes back to the rug and curls up when the light comes on", () => {
    const cat = newCat();
    const w = world(seeded(3));
    for (let i = 0; i < 20 * 40; i++) stepCat(cat, 0.05, true, w);
    for (let i = 0; i < 20 * 60 && !(cat.pose === "loaf" && atHome(cat)); i++) stepCat(cat, 0.05, false, w);
    expect(cat.pose).toBe("loaf");
    expect(Math.hypot(cat.x - CAT_HOME.x, cat.y - CAT_HOME.y)).toBeLessThan(1);
  });

  it("is gentler with reduced motion: no zoomies, hops or spins", () => {
    const cat = newCat();
    const w = world(seeded(11), true);
    const poses = new Set<CatPose>();
    for (let i = 0; i < 20 * 120; i++) {
      stepCat(cat, 0.05, true, w);
      poses.add(cat.pose);
    }
    for (const pose of ["zoom", "hop", "spin"] as const) expect(poses.has(pose)).toBe(false);
    expect(poses.has("walk")).toBe(true);
  });
});

describe("the dark room", () => {
  it("draws the moonlight before the objects, and lays the darkness over the objects alone", () => {
    const engine = src("./engine.ts");
    const moon = engine.indexOf("drawMoonlight(g, this.map.w");
    const objects = engine.indexOf("for (const sprite of sprites) sprite.draw();");
    expect(moon).toBeGreaterThan(-1);
    expect(moon).toBeLessThan(objects);
    // the objects are dimmed on their own layer; nothing "lighter" is drawn over them afterwards
    expect(engine).toContain('sg.globalCompositeOperation = "source-atop"');
    const after = engine.slice(objects, engine.indexOf("private drawPlayer"));
    expect(after).not.toContain("drawMoonlight");
    expect(after).not.toContain("moonlightLayer");
  });

  it("lets the portal's light through the darkness at full strength", () => {
    const engine = src("./engine.ts");
    const dark = engine.indexOf("this.dim(g);");
    expect(engine.indexOf("drawPortalHalo(g")).toBeGreaterThan(dark);
    expect(engine.indexOf("drawPortalLeak(g, bag.x")).toBeGreaterThan(dark);
    const extra = src("./art-extra.ts");
    expect(extra).toContain('ctx.globalCompositeOperation = "lighter"');
  });
});

describe("what the terminal and the form say", () => {
  it("says free email newsletter in the welcome, and the form names both and promises a confirmation email", () => {
    const text = WELCOME.join(" ");
    expect(text).toMatch(/Mothership/);
    const terminal = src("./Terminal.tsx");
    expect(terminal).toMatch(/Subscribe to our free email newsletters/);
    expect(terminal).toContain("NEWSLETTER_OPTIONS");
    expect(terminal).toMatch(/confirmation email first/i);
    const names = NEWSLETTER_OPTIONS.map((o) => o.name).join(" ");
    expect(names).toContain("The React Native Rewind");
    expect(names).toContain("The Agentic Rewind");
  });

  it("keeps the opening short: a header line and a single greeting", () => {
    expect(WELCOME.length).toBe(2);
  });

  it("says the same in the HUD form", () => {
    const form = src("./QuickSignup.tsx");
    expect(form).toContain("The React Native Rewind");
    expect(form).toContain("The Agentic Rewind");
    expect(form).toMatch(/free email newsletters/i);
    expect(form).toMatch(/confirmation link/i);
    const terminal = src("./Terminal.tsx");
    expect(terminal).toMatch(/Subscribe to our free email newsletters/);
    expect(terminal).not.toContain("Choose your signals");
  });
});
