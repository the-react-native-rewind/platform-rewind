import { describe, expect, it } from "vitest";
import { newCat } from "@/game/cat";
import { CAT_HOME, CAT_SOLID, INTRO_FROM, INTRO_TO, interactables, overlaps } from "@/game/room";

describe("Pixel at the opening", () => {
  // The cadet walks straight up from INTRO_FROM to INTRO_TO; its sprite is about 12 px wide.
  const walk = { x: INTRO_FROM.x - 8, y: INTRO_TO.y, w: 16, h: INTRO_FROM.y - INTRO_TO.y };

  it("the walk to the screen is a straight line up", () => {
    expect(INTRO_FROM.x).toBe(INTRO_TO.x);
  });

  it("sleeps beside the walk, never on it: footprint, artwork and pet zone", () => {
    expect(overlaps(CAT_SOLID, walk)).toBe(false);
    // the loaf artwork is about 22 px wide from its top-left
    expect(overlaps({ x: CAT_HOME.x, y: CAT_HOME.y, w: 24, h: 14 }, walk)).toBe(false);
    const cat = interactables.find((item) => item.id === "cat");
    expect(cat && overlaps(cat.bounds, walk)).toBe(false);
  });

  it("is close by and a little off-centre, still on the rug", () => {
    const centre = CAT_HOME.x + 11;
    expect(INTRO_FROM.x - centre).toBeGreaterThan(12);
    expect(INTRO_FROM.x - centre).toBeLessThan(40);
    expect(CAT_HOME.x).toBeGreaterThanOrEqual(134);
  });

  it("starts the game at home", () => {
    const cat = newCat();
    expect([cat.x, cat.y]).toEqual([CAT_HOME.x, CAT_HOME.y]);
  });
});
