import { describe, expect, it } from "vitest";
import {
  centreOf,
  CONSTELLATIONS,
  inView,
  MAX_VIEW_W,
  parallaxLayers,
  spottedPictures,
  START_VIEW,
  VIEW_H,
  wrapX,
  wrapY,
  WORLD,
} from "./telescope";

/** The widths the low-res view actually takes, from a narrow phone to the superwide cap. */
const VIEW_WIDTHS = [160, 320, MAX_VIEW_W];

it("hangs six real, distinct constellations in the sky", () => {
  expect(CONSTELLATIONS).toHaveLength(6);
  expect(new Set(CONSTELLATIONS.map((c) => c.id)).size).toBe(6);
  expect(CONSTELLATIONS.map((c) => c.name).sort()).toEqual(["Cassiopeia", "Cygnus", "Lyra", "Orion", "Scorpius", "Ursa Major"]);
  for (const constellation of CONSTELLATIONS) {
    expect(constellation.note.length).toBeGreaterThan(20);
  }
});

it("keeps Orion and the Scorpion on opposite sides of the sky, as the myth demands", () => {
  const orion = CONSTELLATIONS.find((c) => c.id === "orion");
  const scorpius = CONSTELLATIONS.find((c) => c.id === "scorpius");
  if (!orion || !scorpius) throw new Error("the hunter or the scorpion is missing");
  const dx = wrapX(centreOf(scorpius).x - centreOf(orion).x);
  const apart = Math.min(dx, WORLD.w - dx);
  expect(apart).toBeGreaterThan(WORLD.w / 3);
});

describe.each(CONSTELLATIONS)("$id", (constellation) => {
  it("keeps every star on the torus", () => {
    for (const star of constellation.stars) {
      expect(star.x).toBeGreaterThanOrEqual(0);
      expect(star.x).toBeLessThan(WORLD.w);
      expect(star.y).toBeGreaterThanOrEqual(0);
      expect(star.y).toBeLessThan(WORLD.h);
    }
  });

  it("joins only real stars, never a star to itself", () => {
    for (const [a, b] of constellation.lines) {
      expect(a).not.toBe(b);
      expect(constellation.stars[a]).toBeDefined();
      expect(constellation.stars[b]).toBeDefined();
    }
  });

  it.each(VIEW_WIDTHS)("lights when the gaze centres it (view %d px wide)", (viewW) => {
    const centre = centreOf(constellation);
    const viewX = wrapX(centre.x - viewW / 2);
    const viewY = wrapY(centre.y - VIEW_H / 2);
    expect(inView(constellation, viewX, viewY, viewW)).toBe(true);
  });

  it("lights across the seams too, wherever the lap started", () => {
    const centre = centreOf(constellation);
    const viewX = wrapX(centre.x - 160 + WORLD.w * 3);
    const viewY = wrapY(centre.y - VIEW_H / 2 - WORLD.h * 2);
    expect(inView(constellation, viewX, viewY, 320)).toBe(true);
  });

  it("stays dark on the far side of the torus", () => {
    const centre = centreOf(constellation);
    const viewW = 320;
    const across = wrapX(centre.x + WORLD.w / 2 - viewW / 2);
    const under = wrapY(centre.y + WORLD.h / 2 - VIEW_H / 2);
    expect(inView(constellation, across, wrapY(centre.y - VIEW_H / 2), viewW)).toBe(false);
    expect(inView(constellation, wrapX(centre.x - viewW / 2), under, viewW)).toBe(false);
  });
});

it.each(VIEW_WIDTHS)("opens on empty sky at any width (view %d px wide)", (viewW) => {
  for (const constellation of CONSTELLATIONS) {
    expect(inView(constellation, START_VIEW.x, START_VIEW.y, viewW)).toBe(false);
  }
});

it("wraps x and y onto the torus, so the gaze never hits an edge", () => {
  expect(wrapX(0)).toBe(0);
  expect(wrapX(-10)).toBe(WORLD.w - 10);
  expect(wrapX(WORLD.w + 25)).toBe(25);
  expect(wrapX(WORLD.w * 3)).toBe(0);
  expect(wrapY(0)).toBe(0);
  expect(wrapY(-10)).toBe(WORLD.h - 10);
  expect(wrapY(WORLD.h + 25)).toBe(25);
  expect(wrapY(WORLD.h * 3)).toBe(0);
});

it("edge margins keep half-glimpsed constellations dark", () => {
  const constellation = CONSTELLATIONS[0];
  if (!constellation) throw new Error("no constellations");
  const centre = centreOf(constellation);
  const viewW = 320;
  // Centre sits exactly on the view's left edge: outside the margin, so still dark.
  expect(inView(constellation, wrapX(centre.x), wrapY(centre.y - VIEW_H / 2), viewW)).toBe(false);
});

it("filters the save to real constellations and keeps chart order", () => {
  expect(spottedPictures(["nope", "lyra", "orion", "orion", "cassette"])).toEqual(["orion", "lyra"]);
  expect(spottedPictures([])).toEqual([]);
});

it("lays the same three star sheets every night", () => {
  const layers = parallaxLayers();
  expect(layers).toHaveLength(3);
  expect(parallaxLayers()).toEqual(layers);
  // Ordered far to near, and each wraps on its own factor-scaled periods.
  const factors = layers.map((layer) => layer.factor);
  expect(factors).toEqual([...factors].sort((a, b) => a - b));
  expect(factors[factors.length - 1]).toBe(1);
  for (const layer of layers) {
    expect(layer.periodX).toBe(Math.round(WORLD.w * layer.factor));
    expect(layer.periodY).toBe(Math.round(WORLD.h * layer.factor));
    for (const star of layer.stars) {
      expect(star.x).toBeGreaterThanOrEqual(0);
      expect(star.x).toBeLessThan(layer.periodX);
      expect(star.y).toBeGreaterThanOrEqual(0);
      expect(star.y).toBeLessThan(layer.periodY);
    }
  }
});
