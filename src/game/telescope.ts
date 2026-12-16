/**
 * The night sky behind the window: a 600 x 400 pixel star chart the telescope pans across.
 * Five old star pictures hide in it. Hold one in the lens and it lights up. Pure data and
 * maths here; the canvas work lives in Telescope.tsx.
 */

export type SkyPoint = { x: number; y: number };

export type Constellation = {
  id: string;
  name: string;
  /** One line of flavour, shown the moment the picture lights up. */
  note: string;
  /** Star positions in sky pixels. */
  stars: SkyPoint[];
  /** Pairs of star indices, joined once the picture is lit. */
  lines: [number, number][];
};

/** The whole chart. */
export const SKY = { w: 600, h: 400 } as const;
/** What the lens shows at once. */
export const VIEW = { w: 240, h: 160 } as const;
/** How close (sky px) the lens centre must drift to a picture's centre before it reacts. */
export const SPOT_RADIUS = 40;
/** How long the lens must hold a picture before it lights. */
export const DWELL_MS = 700;
/** Lighting every picture earns the Star shard. */
export const STAR_SHARD = 5;

/** Where the lens starts: the empty middle of the chart, no picture in sight. */
export const START_VIEW: SkyPoint = { x: (SKY.w - VIEW.w) / 2, y: (SKY.h - VIEW.h) / 2 };

/** The green Moon on the chart. The Mothership picture hangs just beside it. */
export const MOON = { x: 346, y: 72, r: 8 } as const;

function shape(ox: number, oy: number, points: [number, number][]): SkyPoint[] {
  return points.map(([x, y]) => ({ x: ox + x, y: oy + y }));
}

export const CONSTELLATIONS: Constellation[] = [
  {
    id: "cassette",
    name: "The Cassette",
    note: "Earth pressed its voices into plastic. We kept the pattern.",
    stars: shape(100, 100, [
      [0, 0], [48, 0], [48, 24], [0, 24], [14, 12], [34, 12],
    ]),
    lines: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5]],
  },
  {
    id: "mothership",
    name: "The Mothership",
    note: "Parked behind the Moon. It watches, fondly.",
    stars: shape(270, 80, [
      [0, 10], [12, 2], [30, 0], [48, 2], [60, 10], [44, 16], [16, 16], [30, 30],
    ]),
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], [6, 7], [7, 5]],
  },
  {
    id: "atom",
    name: "The Atom",
    note: "The mobile tribes drew this one. The nucleus never sleeps.",
    stars: shape(470, 120, [
      [0, 0], [-24, -10], [24, 10], [-24, 10], [24, -10], [0, -18], [0, 18],
    ]),
    lines: [[1, 0], [0, 2], [3, 0], [0, 4], [5, 0], [0, 6]],
  },
  {
    id: "pixel",
    name: "Pixel",
    note: "Four orbits asleep on the rug, one eye on the sky.",
    stars: shape(140, 295, [
      [0, 8], [4, 0], [8, 6], [12, 0], [16, 8], [14, 18], [30, 20], [34, 10], [2, 18],
    ]),
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [0, 8], [8, 5]],
  },
  {
    id: "beacon",
    name: "The Beacon",
    note: "Two signals leave Earth every week. This is where they bend.",
    stars: shape(450, 300, [
      [0, 26], [18, 26], [9, 2], [1, -6], [17, -6], [9, -12],
    ]),
    lines: [[0, 1], [0, 2], [1, 2], [2, 3], [2, 4], [2, 5]],
  },
];

export function centreOf(constellation: Constellation): SkyPoint {
  const n = constellation.stars.length;
  const sum = constellation.stars.reduce((acc, star) => ({ x: acc.x + star.x, y: acc.y + star.y }), { x: 0, y: 0 });
  return { x: sum.x / n, y: sum.y / n };
}

/** Keeps the top-left of the lens on the chart. */
export function clampView(x: number, y: number): SkyPoint {
  return {
    x: Math.min(Math.max(x, 0), SKY.w - VIEW.w),
    y: Math.min(Math.max(y, 0), SKY.h - VIEW.h),
  };
}

/** The picture under the lens centre, or null. The nearest wins if two ever come close. */
export function pictureAt(cx: number, cy: number): Constellation | null {
  let best: Constellation | null = null;
  let bestDist = SPOT_RADIUS;
  for (const constellation of CONSTELLATIONS) {
    const centre = centreOf(constellation);
    const dist = Math.hypot(centre.x - cx, centre.y - cy);
    if (dist <= bestDist) {
      best = constellation;
      bestDist = dist;
    }
  }
  return best;
}

/** The saved list filtered to real pictures, deduped, in chart order. */
export function spottedPictures(saved: string[]): string[] {
  return CONSTELLATIONS.filter((constellation) => saved.includes(constellation.id)).map((constellation) => constellation.id);
}

export type BackgroundStar = { x: number; y: number; bright: boolean; phase: number };

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The loose stars between the pictures. Seeded, so every cadet gets the same night. */
export function backgroundStars(count = 170): BackgroundStar[] {
  const rand = mulberry32(724); // the old dial coordinates, retired to a seed
  const stars: BackgroundStar[] = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.floor(rand() * SKY.w),
      y: Math.floor(rand() * SKY.h),
      bright: rand() < 0.22,
      phase: Math.floor(rand() * 8),
    });
  }
  return stars;
}
