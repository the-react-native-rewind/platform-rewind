/**
 * The night behind the window, the way the telescope sees it: a torus of sky that wraps in
 * every direction, with parallax star layers for depth. Six real Earth constellations hang in
 * it and light up as the gaze drifts across them — no hunting, no checklist. Pure data and
 * maths here; the canvas work lives in Telescope.tsx.
 */

export type SkyPoint = { x: number; y: number };

export type Constellation = {
  id: string;
  name: string;
  /** One line of real mythology or astronomy, shown the moment the constellation lights up. */
  note: string;
  /** Star positions in sky pixels, on the main (nearest) layer. */
  stars: SkyPoint[];
  /** Pairs of star indices, joined once the constellation is lit. */
  lines: [number, number][];
};

/** The sky torus: both x and y wrap around, so the gaze never hits an edge. */
export const WORLD = { w: 960, h: 480 } as const;
/** The view buffer is always this many pixels tall; its width follows the screen's shape. */
export const VIEW_H = 180;
/** The widest the low-res view gets, so superwide screens stay chunky instead of sprawling. */
export const MAX_VIEW_W = 480;
/** A constellation lights once its centre is this far (fraction of the view) inside the edges. */
export const VIEW_MARGIN = 0.16;
/** Seeing every constellation earns the Star shard, quietly. */
export const STAR_SHARD = 5;

/**
 * Where the gaze starts. Every constellation's centre keeps clear of this view's vertical
 * band (they all hang higher or lower, modulo the wrap), so the first look is plain sky at
 * any screen width.
 */
export const START_VIEW: SkyPoint = { x: 60, y: 150 };

/** The green Moon, on the main layer, up among the circumpolar constellations. */
export const MOON = { x: 470, y: 58, r: 9 } as const;

function shape(ox: number, oy: number, points: [number, number][]): SkyPoint[] {
  return points.map(([x, y]) => ({ x: ox + x, y: oy + y }));
}

/**
 * Real constellations, their brightest stars traced the classic way. Orion and Scorpius sit
 * on opposite sides of the sky torus, as the myth demands.
 */
export const CONSTELLATIONS: Constellation[] = [
  {
    id: "orion",
    name: "Orion",
    note: "The Hunter. Three stars make his belt; red Betelgeuse at the shoulder, blue Rigel at the heel.",
    // Betelgeuse, Bellatrix, the belt (Mintaka, Alnilam, Alnitak), Rigel, Saiph.
    stars: shape(80, 330, [
      [34, 0], [6, 4], [14, 26], [20, 28], [26, 30], [8, 52], [36, 48],
    ]),
    lines: [[0, 4], [1, 2], [2, 3], [3, 4], [2, 5], [4, 6]],
  },
  {
    id: "ursa-major",
    name: "Ursa Major",
    note: "The Great Bear. Sailors steered by its Plough: the bowl's edge points to the pole star.",
    // Dubhe, Merak, Phecda, Megrez, Alioth, Mizar, Alkaid.
    stars: shape(240, 60, [
      [4, 0], [0, 14], [16, 18], [18, 4], [32, 2], [44, 6], [54, 14],
    ]),
    lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]],
  },
  {
    id: "cassiopeia",
    name: "Cassiopeia",
    note: "The vain queen on her throne. Her W wheels around the pole and never sets.",
    // Caph, Schedar, Gamma Cas, Ruchbah, Segin.
    stars: shape(430, 100, [
      [0, 2], [10, 10], [20, 2], [30, 8], [40, 0],
    ]),
    lines: [[0, 1], [1, 2], [2, 3], [3, 4]],
  },
  {
    id: "cygnus",
    name: "Cygnus",
    note: "The Swan, flying down the Milky Way. Deneb, in the tail, outshines suns by the thousand.",
    // Deneb, Sadr, Gienah, Delta Cygni, Albireo: the Northern Cross.
    stars: shape(620, 36, [
      [16, 0], [16, 14], [32, 8], [0, 6], [14, 38],
    ]),
    lines: [[0, 1], [1, 2], [1, 3], [1, 4]],
  },
  {
    id: "lyra",
    name: "Lyra",
    note: "The lyre of Orpheus. Its note is Vega, the northern summer's brightest star.",
    // Vega, Zeta, Delta, Sulafat, Sheliak.
    stars: shape(760, 118, [
      [8, 0], [4, 8], [14, 10], [12, 22], [2, 20],
    ]),
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1]],
  },
  {
    id: "scorpius",
    name: "Scorpius",
    note: "The scorpion that felled the Hunter; the sky keeps them apart. Antares glows red at its heart.",
    // The head fan, Antares, then the tail hooking up to Shaula's stinger.
    stars: shape(560, 336, [
      [6, 0], [0, 6], [2, 12], [10, 16], [14, 24], [16, 32], [22, 38], [36, 34], [30, 28],
    ]),
    lines: [[0, 3], [1, 3], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8]],
  },
];

export function centreOf(constellation: Constellation): SkyPoint {
  const n = constellation.stars.length;
  const sum = constellation.stars.reduce((acc, star) => ({ x: acc.x + star.x, y: acc.y + star.y }), { x: 0, y: 0 });
  return { x: sum.x / n, y: sum.y / n };
}

/** Brings any x back onto the torus, in [0, WORLD.w). */
export function wrapX(x: number): number {
  return ((x % WORLD.w) + WORLD.w) % WORLD.w;
}

/** Brings any y back onto the torus, in [0, WORLD.h). */
export function wrapY(y: number): number {
  return ((y % WORLD.h) + WORLD.h) % WORLD.h;
}

/**
 * Whether a constellation's centre sits comfortably inside the view: this is when it lights.
 * The margin keeps half-glimpsed shapes at the edge dark until the gaze actually reaches them.
 */
export function inView(constellation: Constellation, viewX: number, viewY: number, viewW: number, viewH = VIEW_H): boolean {
  const centre = centreOf(constellation);
  const mx = viewW * VIEW_MARGIN;
  const my = viewH * VIEW_MARGIN;
  const dx = wrapX(centre.x - viewX);
  const dy = wrapY(centre.y - viewY);
  return dx >= mx && dx <= viewW - mx && dy >= my && dy <= viewH - my;
}

/** The saved list filtered to real constellations, deduped, in chart order. */
export function spottedPictures(saved: string[]): string[] {
  return CONSTELLATIONS.filter((constellation) => saved.includes(constellation.id)).map((constellation) => constellation.id);
}

export type BackgroundStar = { x: number; y: number; bright: boolean; phase: number };

export type ParallaxLayer = {
  /** How fast this layer follows the gaze. Far layers crawl; depth comes from the difference. */
  factor: number;
  /** The layer repeats seamlessly every `periodX` by `periodY` pixels of its own scrolled space. */
  periodX: number;
  periodY: number;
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
 * The loose stars between the constellations, three sheets deep. Seeded, so every cadet gets
 * the same night. Each layer's periods are its factor times the torus, which is exactly what
 * keeps it seamless when the view wraps in either direction.
 */
export function parallaxLayers(): ParallaxLayer[] {
  return LAYER_SPECS.map((spec) => {
    const rand = mulberry32(spec.seed);
    const periodX = Math.round(WORLD.w * spec.factor);
    const periodY = Math.round(WORLD.h * spec.factor);
    const stars: BackgroundStar[] = [];
    for (let i = 0; i < spec.count; i++) {
      stars.push({
        x: Math.floor(rand() * periodX),
        y: Math.floor(rand() * periodY),
        bright: rand() < spec.bright,
        phase: Math.floor(rand() * 8),
      });
    }
    return { factor: spec.factor, periodX, periodY, stars };
  });
}
