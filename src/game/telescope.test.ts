import { describe, expect, it } from "vitest";
import {
  backgroundStars,
  centreOf,
  clampView,
  CONSTELLATIONS,
  pictureAt,
  SKY,
  SPOT_RADIUS,
  spottedPictures,
  START_VIEW,
  VIEW,
} from "./telescope";

it("hides five distinct star pictures in the sky", () => {
  expect(CONSTELLATIONS).toHaveLength(5);
  expect(new Set(CONSTELLATIONS.map((c) => c.id)).size).toBe(5);
  expect(new Set(CONSTELLATIONS.map((c) => c.name)).size).toBe(5);
});

describe.each(CONSTELLATIONS)("$id", (constellation) => {
  it("keeps every star on the chart", () => {
    for (const star of constellation.stars) {
      expect(star.x).toBeGreaterThanOrEqual(2);
      expect(star.x).toBeLessThanOrEqual(SKY.w - 2);
      expect(star.y).toBeGreaterThanOrEqual(2);
      expect(star.y).toBeLessThanOrEqual(SKY.h - 2);
    }
  });

  it("joins only real stars, never a star to itself", () => {
    for (const [a, b] of constellation.lines) {
      expect(a).not.toBe(b);
      expect(constellation.stars[a]).toBeDefined();
      expect(constellation.stars[b]).toBeDefined();
    }
  });

  it("can be centred in the lens", () => {
    const centre = centreOf(constellation);
    expect(centre.x).toBeGreaterThanOrEqual(VIEW.w / 2);
    expect(centre.x).toBeLessThanOrEqual(SKY.w - VIEW.w / 2);
    expect(centre.y).toBeGreaterThanOrEqual(VIEW.h / 2);
    expect(centre.y).toBeLessThanOrEqual(SKY.h - VIEW.h / 2);
  });

  it("is what the lens finds at its centre", () => {
    const centre = centreOf(constellation);
    expect(pictureAt(centre.x, centre.y)?.id).toBe(constellation.id);
  });
});

it("spaces the pictures so the lens never hesitates between two", () => {
  for (const a of CONSTELLATIONS) {
    for (const b of CONSTELLATIONS) {
      if (a.id === b.id) continue;
      const ca = centreOf(a);
      const cb = centreOf(b);
      expect(Math.hypot(ca.x - cb.x, ca.y - cb.y)).toBeGreaterThan(SPOT_RADIUS * 2);
    }
  }
});

it("opens on empty sky, with no picture already in the lens", () => {
  expect(pictureAt(START_VIEW.x + VIEW.w / 2, START_VIEW.y + VIEW.h / 2)).toBeNull();
});

it("keeps the lens on the chart", () => {
  expect(clampView(-50, -50)).toEqual({ x: 0, y: 0 });
  expect(clampView(9999, 9999)).toEqual({ x: SKY.w - VIEW.w, y: SKY.h - VIEW.h });
  expect(clampView(120, 80)).toEqual({ x: 120, y: 80 });
});

it("filters the save to real pictures and keeps chart order", () => {
  expect(spottedPictures(["nope", "pixel", "cassette", "cassette"])).toEqual(["cassette", "pixel"]);
  expect(spottedPictures([])).toEqual([]);
});

it("draws the same background sky every night", () => {
  const first = backgroundStars();
  expect(backgroundStars()).toEqual(first);
  for (const star of first) {
    expect(star.x).toBeGreaterThanOrEqual(0);
    expect(star.x).toBeLessThan(SKY.w);
    expect(star.y).toBeGreaterThanOrEqual(0);
    expect(star.y).toBeLessThan(SKY.h);
  }
});
