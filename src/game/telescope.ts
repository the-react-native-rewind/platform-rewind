/**
 * The night behind the window, the way the telescope sees it: a cylinder of sky that wraps all
 * the way around, with parallax star layers for depth. Five old star pictures hang in it and
 * light up as the gaze drifts across them — no hunting, no checklist. Pure data and maths here;
 * the canvas work lives in Telescope.tsx.
 */

export type SkyPoint = { x: number; y: number };

export type Constellation = {
  id: string;
  name: string;
  /** One line of flavour, shown the moment the picture lights up. */
  note: string;
  /** Star positions in sky pixels, on the main (nearest) layer. */
  stars: SkyPoint[];
  /** Pairs of star indices, joined once the picture is lit. */
  lines: [number, number][];
};

/** The sky cylinder: x wraps around, y is clamped. */
export const WORLD = { w: 960, h: 480 } as const;
/** The view buffer is always this many pixels tall; its width follows the screen's shape. */
export const VIEW_H = 180;
/** The widest the low-res view gets, so superwide screens stay chunky instead of sprawling. */
export const MAX_VIEW_W = 480;
/** A picture lights once its centre is this far (fraction of the view) inside the edges. */
export const VIEW_MARGIN = 0.16;
/** Seeing every picture earns the Star shard, quietly. */
export const STAR_SHARD = 5;

/**
 * Where the gaze starts. The vertical band this opens on is kept clear of pictures (they all
 * hang higher or lower), so the first look is plain sky at any screen width.
 */
export const START_VIEW: SkyPoint = { x: 60, y: 150 };

/** The green Moon, on the main layer. The Mothership picture hangs just beside it. */
export const MOON = { x: 470, y: 58, r: 9 } as const;

function shape(ox: number, oy: number, points: [number, number][]): SkyPoint[] {
  return points.map(([x, y]) => ({ x: ox + x, y: oy + y }));
}

export const CONSTELLATIONS: Constellation[] = [
  {
    id: "cassette",
    name: "The Cassette",
    note: "Earth pressed its voices into plastic. We kept the pattern.",
    stars: shape(100, 90, [
      [0, 0], [48, 0], [48, 24], [0, 24], [14, 12], [34, 12],
    ]),
    lines: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5]],
  },
  {
    id: "mothership",
    name: "The Mothership",
    note: "Parked behind the Moon. It watches, fondly.",
    stars: shape(380, 56, [
      [0, 10], [12, 2], [30, 0], [48, 2], [60, 10], [44, 16], [16, 16], [30, 30],
    ]),
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], [6, 7], [7, 5]],
  },
  {
    id: "atom",
    name: "The Atom",
    note: "The mobile tribes drew this one. The nucleus never sleeps.",
    stars: shape(660, 110, [
      [0, 0], [-24, -10], [24, 10], [-24, 10], [24, -10], [0, -18], [0, 18],
    ]),
    lines: [[1, 0], [0, 2], [3, 0], [0, 4], [5, 0], [0, 6]],
  },
  {
    id: "pixel",
    name: "Pixel",
    note: "Four orbits asleep on the rug, one eye on the sky.",
    stars: shape(180, 330, [
      [0, 8], [4, 0], [8, 6], [12, 0], [16, 8], [14, 18], [30, 20], [34, 10], [2, 18],
    ]),
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [0, 8], [8, 5]],
  },
  {
    id: "beacon",
    name: "The Beacon",
    note: "Two signals leave Earth every week. This is where they bend.",
    stars: shape(600, 320, [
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

/** Brings any x back onto the cylinder, in [0, WORLD.w). */
export function wrapX(x: number): number {
  return ((x % WORLD.w) + WORLD.w) % WORLD.w;
}

/** Keeps the top of the view on the chart. */
export function clampY(y: number, viewH = VIEW_H): number {
  return Math.min(Math.max(y, 0), WORLD.h - viewH);
}

/**
 * Whether a picture's centre sits comfortably inside the view: this is when it lights. The
 * margin keeps half-glimpsed pictures at the edge dark until the gaze actually reaches them.
 */
export function inView(constellation: Constellation, viewX: number, viewY: number, viewW: number, viewH = VIEW_H): boolean {
  const centre = centreOf(constellation);
  const mx = viewW * VIEW_MARGIN;
  const my = viewH * VIEW_MARGIN;
  const dx = wrapX(centre.x - viewX);
  const dy = centre.y - viewY;
  return dx >= mx && dx <= viewW - mx && dy >= my && dy <= viewH - my;
}

/** The saved list filtered to real pictures, deduped, in chart order. */
export function spottedPictures(saved: string[]): string[] {
  return CONSTELLATIONS.filter((constellation) => saved.includes(constellation.id)).map((constellation) => constellation.id);
}

export type BackgroundStar = { x: number; y: number; bright: boolean; phase: number };

export type ParallaxLayer = {
  /** How fast this layer follows the gaze. Far layers crawl; depth comes from the difference. */
  factor: number;
  /** The layer repeats seamlessly every `period` pixels of its own scrolled space. */
  period: number;
  stars: BackgroundStar[];
};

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

const LAYER_SPECS = [
  { factor: 0.45, count: 190, bright: 0.08, seed: 7 },
  { factor: 0.7, count: 150, bright: 0.16, seed: 2 },
  { factor: 1, count: 110, bright: 0.3, seed: 4 },
] as const;

/**
 * The loose stars between the pictures, three sheets deep. Seeded, so every cadet gets the
 * same night. Each layer's x period is its factor times the cylinder, which is exactly what
 * keeps it seamless when the view wraps.
 */
export function parallaxLayers(): ParallaxLayer[] {
  return LAYER_SPECS.map((spec) => {
    const rand = mulberry32(spec.seed);
    const period = Math.round(WORLD.w * spec.factor);
    const height = (WORLD.h - VIEW_H) * spec.factor + VIEW_H;
    const stars: BackgroundStar[] = [];
    for (let i = 0; i < spec.count; i++) {
      stars.push({
        x: Math.floor(rand() * period),
        y: Math.floor(rand() * height),
        bright: rand() < spec.bright,
        phase: Math.floor(rand() * 8),
      });
    }
    return { factor: spec.factor, period, stars };
  });
}
