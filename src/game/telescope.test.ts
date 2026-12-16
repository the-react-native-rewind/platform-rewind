import { describe, expect, it } from "vitest";
import {
  centreOf,
  clampY,
  CONSTELLATIONS,
  inView,
  MAX_VIEW_W,
  parallaxLayers,
  spottedPictures,
  START_VIEW,
  VIEW_H,
  VIEW_MARGIN,
  wrapX,
  WORLD,
} from "./telescope";

/** The widths the low-res view actually takes, from a narrow phone to the superwide cap. */
const VIEW_WIDTHS = [160, 320, MAX_VIEW_W];

it("hangs five distinct star pictures in the sky", () => {
  expect(CONSTELLATIONS).toHaveLength(5);
  expect(new Set(CONSTELLATIONS.map((c) => c.id)).size).toBe(5);
  expect(new Set(CONSTELLATIONS.map((c) => c.name)).size).toBe(5);
});

describe.each(CONSTELLATIONS)("$id", (constellation) => {
  it("keeps every star on the cylinder", () => {
    for (const star of constellation.stars) {
      expect(star.x).toBeGreaterThanOrEqual(0);
      expect(star.x).toBeLessThan(WORLD.w);
      expect(star.y).toBeGreaterThanOrEqual(2);
      expect(star.y).toBeLessThanOrEqual(WORLD.h - 2);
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
    const viewY = clampY(centre.y - VIEW_H / 2);
    expect(inView(constellation, viewX, viewY, viewW)).toBe(true);
  });

  it("stays dark on the far side of the cylinder", () => {
    const centre = centreOf(constellation);
    const viewW = 320;
    const viewX = wrapX(centre.x + WORLD.w / 2 - viewW / 2);
    expect(inView(constellation, viewX, clampY(centre.y - VIEW_H / 2), viewW)).toBe(false);
  });

  it("hangs where a clamped gaze can still reach it", () => {
    const centre = centreOf(constellation);
    expect(centre.y).toBeGreaterThanOrEqual(VIEW_H * VIEW_MARGIN);
    expect(centre.y).toBeLessThanOrEqual(WORLD.h - VIEW_H * VIEW_MARGIN);
  });
});

it.each(VIEW_WIDTHS)("opens on empty sky at any width (view %d px wide)", (viewW) => {
  for (const constellation of CONSTELLATIONS) {
    expect(inView(constellation, START_VIEW.x, START_VIEW.y, viewW)).toBe(false);
  }
});

it("wraps x onto the cylinder", () => {
  expect(wrapX(0)).toBe(0);
  expect(wrapX(-10)).toBe(WORLD.w - 10);
  expect(wrapX(WORLD.w + 25)).toBe(25);
  expect(wrapX(WORLD.w * 3)).toBe(0);
});

it("clamps y to the chart", () => {
  expect(clampY(-40)).toBe(0);
  expect(clampY(9999)).toBe(WORLD.h - VIEW_H);
  expect(clampY(120)).toBe(120);
});

it("edge margins keep half-glimpsed pictures dark", () => {
  const constellation = CONSTELLATIONS[0];
  if (!constellation) throw new Error("no pictures");
  const centre = centreOf(constellation);
  const viewW = 320;
  // Centre sits exactly on the view's left edge: outside the margin, so still dark.
  expect(inView(constellation, wrapX(centre.x), clampY(centre.y - VIEW_H / 2), viewW)).toBe(false);
});

it("filters the save to real pictures and keeps chart order", () => {
  expect(spottedPictures(["nope", "pixel", "cassette", "cassette"])).toEqual(["cassette", "pixel"]);
  expect(spottedPictures([])).toEqual([]);
});

it("lays the same three star sheets every night", () => {
  const layers = parallaxLayers();
  expect(layers).toHaveLength(3);
  expect(parallaxLayers()).toEqual(layers);
  // Ordered far to near, and each wraps on its own factor-scaled period.
  const factors = layers.map((layer) => layer.factor);
  expect(factors).toEqual([...factors].sort((a, b) => a - b));
  expect(factors[factors.length - 1]).toBe(1);
  for (const layer of layers) {
    expect(layer.period).toBe(Math.round(WORLD.w * layer.factor));
    for (const star of layer.stars) {
      expect(star.x).toBeGreaterThanOrEqual(0);
      expect(star.x).toBeLessThan(layer.period);
      expect(star.y).toBeGreaterThanOrEqual(0);
      // The sheet is tall enough for the deepest clamped gaze, scaled by its own factor.
      expect(star.y).toBeLessThanOrEqual((WORLD.h - VIEW_H) * layer.factor + VIEW_H);
    }
  }
});
