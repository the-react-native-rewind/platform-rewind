/**
 * The cabinet's invaders run.
 *
 * Waves get faster, shoot more, and field more shielded aliens. From wave 4 a mothership
 * patrols the top and has to fall before the wave is clear. Clearing a wave offers three
 * power-ups; the run keeps the ones you take. Pulse (a separate button) spends a charge
 * to blast whatever is close to the ship.
 *
 * No canvas in here, so the rules can be tested on their own.
 */

export const FIELD_W = 320;
export const FIELD_H = 180;
export const PLAYER_W = 14;
export const PLAYER_H = 6;
export const PLAYER_Y = 140;
const PLAYER_SPEED = 110;
const MARGIN = 6;

const ALIEN_W = 12;
const ALIEN_H = 8;
const COLS = 8;
const PITCH_X = 34;
const PITCH_Y = 14;
const FORM_X = 24;
const DROP = 8;

const SHOT_W = 2;
const SHOT_H = 5;
const MOTHER_W = 36;
const MOTHER_H = 10;

export const POWER_IDS = ["rapid", "twin", "spread", "pierce", "hull", "plate", "burst", "pulse", "swift", "nova"] as const;
export type PowerId = (typeof POWER_IDS)[number];

export const POWER_LABEL: Record<PowerId, string> = {
  rapid: "Rapid fire",
  twin: "Twin shot",
  spread: "Spread shot",
  pierce: "Piercing shot",
  hull: "Extra ship",
  plate: "Hull plate",
  burst: "Burst",
  pulse: "Pulse charge",
  swift: "Swift shots",
  nova: "Wider pulse",
};

export const POWER_BLURB: Record<PowerId, string> = {
  rapid: "The ship fires on its own, faster.",
  twin: "A second barrel, side by side.",
  spread: "Shots fan out to the sides.",
  pierce: "Shots pass through one more target.",
  hull: "One more ship.",
  plate: "A plate that soaks the next hit.",
  burst: "Each automatic shot is a quick pair.",
  pulse: "One more pulse charge.",
  swift: "Those shots cross the field faster.",
  nova: "The pulse reaches farther from the ship.",
};

export type Shot = { x: number; y: number; vx: number; vy: number; kind: "player" | "alien"; pierce: number };
export type Alien = { col: number; row: number; alive: boolean; hp: number; shield: number; shieldMax: number };
export type PulseFx = { life: number; radius: number };
export type Mothership = { x: number; y: number; dir: 1 | -1; hp: number; w: number; h: number; fire: number };

export type InvaderState = {
  playerX: number;
  formation: { x: number; y: number; dir: 1 | -1 };
  aliens: Alien[];
  shots: Shot[];
  mothership: Mothership | null;
  march: number;
  alienFire: number;
  fireCooldown: number;
  score: number;
  lives: number;
  plates: number;
  frame: number;
  wave: number;
  marchEvery: number;
  fireEvery: number;
  alienShotSpeed: number;
  stepX: number;
  cooldownMax: number;
  barrels: number;
  spread: boolean;
  pierce: number;
  shotSpeed: number;
  burst: number;
  pulseCharges: number;
  pulseRadius: number;
  pulseFx: PulseFx | null;
  offers: PowerId[];
  status: "play" | "choose" | "lost";
};

export type InvaderInput = { left: boolean; right: boolean; pulse: boolean };
export type Box = { x: number; y: number; w: number; h: number };

function tune(wave: number) {
  const rows = Math.min(6, 2 + wave);
  const shielded = wave <= 1 ? 0 : wave === 2 ? 4 : wave === 3 ? 3 : 2;
  const armor = wave >= 6 ? 3 : 2;
  return {
    rows,
    shielded,
    armor,
    formY: 22 + Math.min(24, (wave - 1) * 2),
    marchEvery: Math.max(0.1, 0.5 - (wave - 1) * 0.035),
    fireEvery: Math.max(0.28, 1.4 - (wave - 1) * 0.08),
    alienShotSpeed: 40 + wave * 6,
    stepX: Math.min(10, 4 + Math.floor((wave - 1) / 2)),
    mother: wave >= 4,
    motherHp: 4 + Math.floor(wave / 2),
  };
}

function blank(): InvaderState {
  return {
    playerX: Math.round(FIELD_W / 2 - PLAYER_W / 2),
    formation: { x: FORM_X, y: 22, dir: 1 },
    aliens: [],
    shots: [],
    mothership: null,
    march: 0,
    alienFire: 0.6,
    fireCooldown: 0,
    score: 0,
    lives: 3,
    plates: 0,
    frame: 0,
    wave: 1,
    marchEvery: 0.5,
    fireEvery: 1.4,
    alienShotSpeed: 46,
    stepX: 4,
    cooldownMax: 0.34,
    barrels: 1,
    spread: false,
    pierce: 0,
    shotSpeed: 140,
    burst: 1,
    pulseCharges: 2,
    pulseRadius: 48,
    pulseFx: null,
    offers: [],
    status: "play",
  };
}

function beginWave(prev: InvaderState, wave: number): InvaderState {
  const next = tune(wave);
  const aliens: Alien[] = [];
  for (let row = 0; row < next.rows; row++) {
    for (let col = 0; col < COLS; col++) {
      const n = row * COLS + col;
      const shield = next.shielded > 0 && n % next.shielded === 0 ? next.armor : 0;
      aliens.push({ col, row, alive: true, hp: 1, shield, shieldMax: shield });
    }
  }
  return {
    ...prev,
    wave,
    status: "play",
    offers: [],
    aliens,
    shots: [],
    formation: { x: FORM_X, y: next.formY, dir: 1 },
    march: 0,
    frame: 0,
    alienFire: 0.45,
    fireCooldown: 0,
    marchEvery: next.marchEvery,
    fireEvery: next.fireEvery,
    alienShotSpeed: next.alienShotSpeed,
    stepX: next.stepX,
    mothership: next.mother
      ? { x: -MOTHER_W, y: 8, dir: 1, hp: next.motherHp, w: MOTHER_W, h: MOTHER_H, fire: 1.2 }
      : null,
  };
}

export function createInvaders(): InvaderState {
  return beginWave(blank(), 1);
}

export function alienBox(state: InvaderState, alien: Alien): Box {
  return {
    x: state.formation.x + alien.col * PITCH_X,
    y: state.formation.y + alien.row * PITCH_Y,
    w: ALIEN_W,
    h: ALIEN_H,
  };
}

export function mothershipBox(ship: Mothership): Box {
  return { x: ship.x, y: ship.y, w: ship.w, h: ship.h };
}

export function playerBox(state: InvaderState): Box {
  return { x: state.playerX, y: PLAYER_Y, w: PLAYER_W, h: PLAYER_H };
}

function hits(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function alive(state: InvaderState): Alien[] {
  return state.aliens.filter((alien) => alien.alive);
}

function copyState(prev: InvaderState): InvaderState {
  return {
    ...prev,
    aliens: prev.aliens.map((alien) => ({ ...alien })),
    shots: prev.shots.map((shot) => ({ ...shot })),
    formation: { ...prev.formation },
    mothership: prev.mothership ? { ...prev.mothership } : null,
    pulseFx: prev.pulseFx ? { ...prev.pulseFx } : null,
    offers: [...prev.offers],
  };
}

function maxed(state: InvaderState, id: PowerId): boolean {
  if (id === "rapid") return state.cooldownMax <= 0.09;
  if (id === "twin") return state.barrels >= 3;
  if (id === "spread") return state.spread;
  if (id === "pierce") return state.pierce >= 3;
  if (id === "hull") return state.lives >= 6;
  if (id === "plate") return state.plates >= 4;
  if (id === "burst") return state.burst >= 3;
  if (id === "pulse") return state.pulseCharges >= 5;
  if (id === "swift") return state.shotSpeed >= 240;
  return state.pulseRadius >= 76;
}

function rollOffers(state: InvaderState, rng: () => number): PowerId[] {
  const fresh = POWER_IDS.filter((id) => !maxed(state, id));
  const bag = [...(fresh.length >= 3 ? fresh : POWER_IDS)];
  const picked: PowerId[] = [];
  while (picked.length < 3 && bag.length) {
    const index = Math.min(bag.length - 1, Math.floor(rng() * bag.length));
    const [id] = bag.splice(index, 1);
    if (id && !picked.includes(id)) picked.push(id);
  }
  return picked;
}

function grant(state: InvaderState, id: PowerId): InvaderState {
  const next = { ...state };
  if (id === "rapid") next.cooldownMax = Math.max(0.08, state.cooldownMax * 0.75);
  if (id === "twin") next.barrels = Math.min(3, state.barrels + 1);
  if (id === "spread") next.spread = true;
  if (id === "pierce") next.pierce = Math.min(3, state.pierce + 1);
  if (id === "hull") next.lives = Math.min(6, state.lives + 1);
  if (id === "plate") next.plates = Math.min(4, state.plates + 1);
  if (id === "burst") next.burst = Math.min(3, state.burst + 1);
  if (id === "pulse") next.pulseCharges = Math.min(5, state.pulseCharges + 1);
  if (id === "swift") next.shotSpeed = Math.min(260, state.shotSpeed + 40);
  if (id === "nova") next.pulseRadius = Math.min(76, state.pulseRadius + 14);
  return next;
}

/** Takes one offered power and starts the next, harder wave. Ignored unless a wave was just cleared. */
export function choosePower(prev: InvaderState, id: PowerId): InvaderState {
  if (prev.status !== "choose" || !prev.offers.includes(id)) return prev;
  return beginWave(grant(prev, id), prev.wave + 1);
}

function movePlayer(state: InvaderState, dt: number, input: InvaderInput) {
  const minX = MARGIN;
  const maxX = FIELD_W - MARGIN - PLAYER_W;
  let dx = 0;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  state.playerX = Math.round(Math.min(maxX, Math.max(minX, state.playerX + dx * PLAYER_SPEED * dt)));
}

function march(state: InvaderState): InvaderState {
  const dir = state.formation.dir;
  const nextX = state.formation.x + dir * state.stepX;
  const probe = { ...state, formation: { ...state.formation, x: nextX } };
  const wall = alive(probe).some((alien) => {
    const box = alienBox(probe, alien);
    return box.x < MARGIN || box.x + box.w > FIELD_W - MARGIN;
  });
  if (wall) {
    return {
      ...state,
      frame: state.frame + 1,
      formation: { x: state.formation.x, y: state.formation.y + DROP, dir: (dir * -1) as 1 | -1 },
    };
  }
  return { ...state, frame: state.frame + 1, formation: { ...state.formation, x: nextX } };
}

function lowestInColumn(state: InvaderState, col: number): Alien | null {
  let found: Alien | null = null;
  for (const alien of state.aliens) {
    if (!alien.alive || alien.col !== col) continue;
    if (!found || alien.row > found.row) found = alien;
  }
  return found;
}

function firePlayer(state: InvaderState) {
  const ship = playerBox(state);
  const offsets = state.barrels === 1 ? [0] : state.barrels === 2 ? [-5, 5] : [-8, 0, 8];
  for (let round = 0; round < state.burst; round++) {
    const y = ship.y - SHOT_H - round * 7;
    for (const offset of offsets) {
      const x = ship.x + Math.floor(ship.w / 2) - 1 + offset;
      state.shots.push({ x, y, vx: 0, vy: -state.shotSpeed, kind: "player", pierce: state.pierce });
      if (state.spread) {
        state.shots.push({ x, y, vx: -40, vy: -state.shotSpeed, kind: "player", pierce: state.pierce });
        state.shots.push({ x, y, vx: 40, vy: -state.shotSpeed, kind: "player", pierce: state.pierce });
      }
    }
  }
  state.fireCooldown = state.cooldownMax;
}

function shipCenter(state: InvaderState) {
  const ship = playerBox(state);
  return { x: ship.x + ship.w / 2, y: ship.y + ship.h / 2 };
}

function inPulse(state: InvaderState, x: number, y: number): boolean {
  const ship = shipCenter(state);
  const dx = x - ship.x;
  const dy = y - ship.y;
  return dx * dx + dy * dy <= state.pulseRadius * state.pulseRadius;
}

/** Kills invaders inside a circle around the ship and starts the ring. */
function pulse(state: InvaderState) {
  if (state.pulseCharges <= 0) return;
  state.pulseCharges -= 1;
  state.pulseFx = { life: 0, radius: state.pulseRadius };
  for (const alien of state.aliens) {
    if (!alien.alive) continue;
    const box = alienBox(state, alien);
    if (!inPulse(state, box.x + box.w / 2, box.y + box.h / 2)) continue;
    alien.alive = false;
    alien.shield = 0;
    state.score += 10;
  }
  if (state.mothership) {
    const box = mothershipBox(state.mothership);
    if (inPulse(state, box.x + box.w / 2, box.y + box.h / 2)) {
      state.mothership.hp -= 2;
      state.score += 20;
      if (state.mothership.hp <= 0) {
        state.score += 100;
        state.mothership = null;
      }
    }
  }
}

function hurtAlien(alien: Alien): boolean {
  if (alien.shield > 0) {
    alien.shield -= 1;
    if (alien.shield > 0) return false;
    alien.alive = false;
    return true;
  }
  alien.hp -= 1;
  if (alien.hp <= 0) {
    alien.alive = false;
    return true;
  }
  return false;
}

/**
 * Advances the run. `rng` picks which column fires and which power-ups are offered.
 * A lost ship stays lost. A cleared wave waits until `choosePower`.
 */
export function tickInvaders(prev: InvaderState, dt: number, input: InvaderInput, rng: () => number = Math.random): InvaderState {
  if (prev.status !== "play" || dt <= 0) return prev;
  let state = copyState(prev);
  movePlayer(state, dt, input);

  if (input.pulse) pulse(state);
  if (state.pulseFx) {
    state.pulseFx.life += dt;
    if (state.pulseFx.life >= 0.36) state.pulseFx = null;
  }

  state.fireCooldown = Math.max(0, state.fireCooldown - dt);
  if (state.fireCooldown <= 0) firePlayer(state);

  state.march += dt;
  let steps = 0;
  while (state.march >= state.marchEvery && steps < 4) {
    state.march -= state.marchEvery;
    state = march(state);
    steps += 1;
  }

  if (state.mothership) {
    const speed = 22 + state.wave * 3;
    state.mothership.x += state.mothership.dir * speed * dt;
    if (state.mothership.x > FIELD_W - state.mothership.w - MARGIN) state.mothership.dir = -1;
    if (state.mothership.x < MARGIN) state.mothership.dir = 1;
    state.mothership.fire -= dt;
    if (state.mothership.fire <= 0) {
      state.mothership.fire = Math.max(0.7, 1.6 - state.wave * 0.05);
      state.shots.push({
        x: state.mothership.x + Math.floor(state.mothership.w / 2),
        y: state.mothership.y + state.mothership.h,
        vx: 0,
        vy: state.alienShotSpeed,
        kind: "alien",
        pierce: 0,
      });
    }
  }

  state.alienFire += dt;
  if (state.alienFire >= state.fireEvery) {
    state.alienFire = 0;
    const columns = [...new Set(alive(state).map((alien) => alien.col))];
    if (columns.length) {
      const col = columns[Math.min(columns.length - 1, Math.floor(rng() * columns.length))]!;
      const shooter = lowestInColumn(state, col);
      if (shooter) {
        const box = alienBox(state, shooter);
        state.shots.push({ x: box.x + Math.floor(box.w / 2), y: box.y + box.h, vx: 0, vy: state.alienShotSpeed, kind: "alien", pierce: 0 });
      }
    }
  }

  state.shots = state.shots
    .map((shot) => ({ ...shot, x: shot.x + shot.vx * dt, y: shot.y + shot.vy * dt }))
    .filter((shot) => shot.y > -SHOT_H && shot.y < FIELD_H && shot.x > -8 && shot.x < FIELD_W + 8);

  const spent = new Set<Shot>();
  for (const shot of state.shots) {
    if (shot.kind !== "player" || spent.has(shot)) continue;
    const shotBox = { x: shot.x, y: shot.y, w: SHOT_W, h: SHOT_H };
    if (state.mothership && state.mothership.hp > 0 && hits(shotBox, mothershipBox(state.mothership))) {
      state.mothership.hp -= 1;
      state.score += 20;
      if (state.mothership.hp <= 0) {
        state.score += 100;
        state.mothership = null;
      }
      if (shot.pierce > 0) shot.pierce -= 1;
      else spent.add(shot);
      if (spent.has(shot)) continue;
    }
    for (const alien of state.aliens) {
      if (!alien.alive || spent.has(shot)) continue;
      if (!hits(shotBox, alienBox(state, alien))) continue;
      if (hurtAlien(alien)) state.score += 10;
      if (shot.pierce > 0) shot.pierce -= 1;
      else spent.add(shot);
    }
  }

  const ship = playerBox(state);
  for (const shot of state.shots) {
    if (shot.kind !== "alien" || spent.has(shot)) continue;
    if (!hits({ x: shot.x, y: shot.y, w: SHOT_W, h: SHOT_H }, ship)) continue;
    spent.add(shot);
    if (state.plates > 0) state.plates -= 1;
    else state.lives -= 1;
  }
  state.shots = state.shots.filter((shot) => !spent.has(shot));

  const landed = alive(state).some((alien) => alienBox(state, alien).y + ALIEN_H >= PLAYER_Y);
  const formationGone = alive(state).length === 0;
  const motherGone = !state.mothership || state.mothership.hp <= 0;
  if (state.lives <= 0 || landed) state.status = "lost";
  else if (formationGone && motherGone) {
    state.status = "choose";
    state.offers = rollOffers(state, rng);
    state.mothership = null;
  }
  return state;
}
