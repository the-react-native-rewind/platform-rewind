import { describe, expect, it } from "vitest";
import { DEFAULT_FRAME, frameRect, parseManifest, PROP_SPOTS, SPRITE_NAMES } from "./sprites";

describe("parseManifest", () => {
  it("returns nothing for junk", () => {
    expect(parseManifest(null)).toEqual({});
    expect(parseManifest("cadet.png")).toEqual({});
    expect(parseManifest({ sprites: [] })).toEqual({});
  });

  it("fills a character with the defaults: 32×32, four directions, four walk frames, feet anchor", () => {
    const m = parseManifest({ sprites: { cadet: { file: "cadet.png" } } });
    expect(m.cadet).toMatchObject({
      file: "cadet.png",
      frameWidth: DEFAULT_FRAME,
      frameHeight: DEFAULT_FRAME,
      frames: 4,
      anchor: { x: 16, y: 31 },
    });
    expect(m.cadet?.directions).toHaveLength(4);
  });

  it("uses the manifest defaults and falls back on bad numbers", () => {
    const m = parseManifest({
      defaults: { frameWidth: 16, frameHeight: 24 },
      sprites: { plant: { file: "plant.png", frames: 999, fps: -3, anchor: { x: 400, y: "x" } } },
    });
    expect(m.plant).toMatchObject({ frameWidth: 16, frameHeight: 24, frames: 1, fps: 8, directions: ["down"] });
    expect(m.plant?.anchor).toEqual({ x: 8, y: 23 });
  });

  it("ignores unknown names and unsafe file names", () => {
    const m = parseManifest({
      sprites: {
        dragon: { file: "dragon.png" },
        cat: { file: "../secrets.png" },
        lamp: { file: "https://evil.example/lamp.png" },
        crate: { file: "crate.svg" },
      },
    });
    expect(m).toEqual({});
  });
});

describe("frameRect", () => {
  const cadet = parseManifest({ sprites: { cadet: { file: "cadet.png", directions: ["down", "left", "right", "up"], frames: 4, idleFrame: 1 } } }).cadet!;
  const lamp = parseManifest({ sprites: { lamp: { file: "lamp.png", frames: 3, fps: 2 } } }).lamp!;

  it("picks the row by direction and the column by walk step", () => {
    expect(frameRect(cadet, { facing: "right", moving: true, step: 6 })).toEqual({ sx: 64, sy: 64, sw: 32, sh: 32 });
  });

  it("shows the idle frame when standing still", () => {
    expect(frameRect(cadet, { facing: "up", moving: false, step: 3 })).toEqual({ sx: 32, sy: 96, sw: 32, sh: 32 });
  });

  it("loops a prop over time", () => {
    expect(frameRect(lamp, { t: 0 }).sx).toBe(0);
    expect(frameRect(lamp, { t: 1 }).sx).toBe(64);
    expect(frameRect(lamp, { t: 1.5 }).sx).toBe(0);
  });
});

it("has a spot for every prop that can be replaced", () => {
  for (const name of SPRITE_NAMES) if (name !== "cadet") expect(PROP_SPOTS[name]).toBeDefined();
});
