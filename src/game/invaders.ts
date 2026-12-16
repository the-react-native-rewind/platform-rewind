/**
 * The cabinet's invaders run.
 *
 * Waves make the aliens tougher: more hull, more shields, more shots. They do not simply
 * start lower and sprint. Every fifth wave a boss mothership arrives and fills the air.
 * The ship fires on its own, with at most four shots in flight. Pulse spends a charge,
 * regenerates slowly, and clears invaders and their bullets inside a ring around the ship.
 *
 * No canvas in here, so the rules can be tested on their own.
 */

export const FIELD_W = 320;
export const FIELD_H = 180;
export const PLAYER_W = 14;
export const PLAYER_H = 6;
export const PLAYER_Y = 140;
export const MAX_PLAYER_SHOTS = 4;
const PLAYER_SPEED = 110;
const MARGIN = 6;

const ALIEN_W = 12;
const ALIEN_H = 8;
const COLS = 8;
const PITCH_X = 34;
const PITCH_Y = 14;
const FORM_X = 24;
const FORM_Y = 20;
const DROP = 8;

const SHOT_W = 2;
const SHOT_H = 5;

export const POWER_IDS = ["laser", "homing", "flak", "hull", "plate", "pulse", "wing", "drag"] as const;
export type PowerId = (typeof POWER_IDS)[number];

export const POWER_LABEL: Record<PowerId, string> = {
  laser: "Beam",
  homing: "Seeker",
  flak: "Flak",
  hull: "Extra ship",
  plate: "Hull plate",
  pulse: "Pulse cell",
  wing: "Wing gun",
  drag: "Drag field",
};

export const POWER_BLURB: Record<PowerId, string> = {
  laser: "A beam cuts the whole column.",
  homing: "Shots chase an invader and hit twice.",
  flak: "A hit bursts into nearby invaders.",
  hull: "One more ship.",
  plate: "A plate that soaks the next hit.",
  pulse: "Another charge, and they return faster.",
  wing: "A second gun off to the side.",
  drag: "The formation marches more slowly.",
};

export type Shot = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: "player" | "alien";
  pierce: number;
  damage?: number;
  homing?: boolean;
  flak?: boolean;
  beam?: boolean;
  life?: number;
  struck?: string[];
};
export type Alien = { col: number; row: number; alive: boolean; hp: number; shield: number; shieldMax: number };
export type PulseFx = { life: number; radius: number };
export type Mothership = { x: number; y: number; dir: 1 | -1; hp: number; maxHp: number; w: number; h: number; fire: number; boss: boolean };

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
  alienGuns: number;
  stepX: number;
  laser: boolean;
  homing: boolean;
  flak: boolean;
  wing: boolean;
  drag: number;
  pulseCharges: number;
  pulseMax: number;
  pulseRegenEvery: number;
  pulseRegenTimer: number;
  pulseRadius: number;
  pulseFx: PulseFx | null;
  offers: PowerId[];
  status: "play" | "choose" | "lost";
};

export type InvaderInput = { left: boolean; right: boolean; pulse: boolean };
export type Box = { x: number; y: number; w: number; h: number };

function tune(wave: number) {
  const boss = wave > 0 && wave % 5 === 0;
  const rows = boss ? 2 : Math.min(5, 3 + Math.floor((wave - 1) / 5));
  const shielded = wave <= 1 ? 0 : wave < 5 ? 4 : wave < 8 ? 3 : 2;
  const armor = wave < 4 ? 1 : wave < 8 ? 2 : 3;
  return {
    rows,
    shielded,
    armor,
    hp: 1 + Math.floor((wave - 1) / 5),
    formY: FORM_Y,
    marchEvery: Math.max(0.36, 0.55 - (wave - 1) * 0.012),
    fireEvery: Math.max(0.75, 1.55 - (wave - 1) * 0.035),
    alienShotSpeed: Math.min(58, 34 + wave),
    alienGuns: Math.min(3, 1 + Math.floor((wave - 1) / 4)),
    stepX: 4,
    boss,
    bossHp: 12 + wave * 2,
  };
}

function blank(): InvaderState {
  return {
    playerX: Math.round(FIELD_W / 2 - PLAYER_W / 2),
    formation: { x: FORM_X, y: FORM_Y, dir: 1 },
    aliens: [],
    shots: [],
    mothership: null,
    march: 0,
    alienFire: 0.8,
    fireCooldown: 0,
    score: 0,
    lives: 3,
    plates: 0,
    frame: 0,
    wave: 1,
    marchEvery: 0.55,
    fireEvery: 1.55,
    alienShotSpeed: 35,
    alienGuns: 1,
    stepX: 4,
    laser: false,
    homing: false,
    flak: false,
    wing: false,
    drag: 1,
    pulseCharges: 2,
    pulseMax: 3,
    pulseRegenEvery: 8,
    pulseRegenTimer: 0,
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
      aliens.push({ col, row, alive: true, hp: next.hp, shield, shieldMax: shield });
    }
  }
  const bossW = 72;
  const bossH = 16;
  return {
    ...prev,
    lives: prev.lives,
    wave,
    status: "play",
    offers: [],
    aliens,
    shots: [],
    formation: { x: FORM_X, y: next.formY, dir: 1 },
    march: 0,
    frame: 0,
    alienFire: 0.6,
    fireCooldown: 0,
    marchEvery: next.marchEvery * prev.drag,
    fireEvery: next.fireEvery,
    alienShotSpeed: next.alienShotSpeed,
    alienGuns: next.alienGuns,
    stepX: next.stepX,
    mothership: next.boss
      ? { x: Math.round((FIELD_W - bossW) / 2), y: 6, dir: 1, hp: next.bossHp, maxHp: next.bossHp, w: bossW, h: bossH, fire: 1.1, boss: true }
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
    shots: prev.shots.map((shot) => ({ ...shot, struck: shot.struck ? [...shot.struck] : undefined })),
    formation: { ...prev.formation },
    mothership: prev.mothership ? { ...prev.mothership } : null,
    pulseFx: prev.pulseFx ? { ...prev.pulseFx } : null,
    offers: [...prev.offers],
  };
}

function maxed(state: InvaderState, id: PowerId): boolean {
  if (id === "laser") return state.laser;
  if (id === "homing") return state.homing;
  if (id === "flak") return state.flak;
  if (id === "hull") return state.lives >= 6;
  if (id === "plate") return state.plates >= 4;
  if (id === "pulse") return state.pulseMax >= 4;
  if (id === "wing") return state.wing;
  return state.drag >= 1.45;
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
  if (id === "laser") next.laser = true;
  if (id === "homing") next.homing = true;
  if (id === "flak") next.flak = true;
  if (id === "hull") next.lives = Math.min(6, state.lives + 1);
  if (id === "plate") next.plates = Math.min(4, state.plates + 1);
  if (id === "pulse") {
    next.pulseMax = Math.min(4, state.pulseMax + 1);
    next.pulseCharges = Math.min(next.pulseMax, state.pulseCharges + 1);
    next.pulseRegenEvery = Math.max(5, state.pulseRegenEvery - 1.5);
  }
  if (id === "wing") next.wing = true;
  if (id === "drag") next.drag = Math.min(1.45, Math.round((state.drag + 0.15) * 100) / 100);
  return next;
}

/** Takes one offered power and starts the next wave. Ignored unless a wave was just cleared. */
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

function playerShotCount(state: InvaderState): number {
  return state.shots.filter((shot) => shot.kind === "player").length;
}

function firePlayer(state: InvaderState) {
  const volley = state.wing ? 2 : 1;
  if (playerShotCount(state) + volley > MAX_PLAYER_SHOTS) return;
  const ship = playerBox(state);
  const offsets = state.wing ? [-10, 8] : [0];
  for (const offset of offsets) {
    const x = ship.x + Math.floor(ship.w / 2) - 1 + offset;
    if (state.laser) {
      state.shots.push({ x, y: ship.y, vx: 0, vy: 0, kind: "player", pierce: 0, damage: 1, beam: true, life: 0.16, flak: state.flak, struck: [] });
    } else {
      state.shots.push({
        x,
        y: ship.y - SHOT_H,
        vx: 0,
        vy: -150,
        kind: "player",
        pierce: 0,
        damage: state.homing ? 2 : 1,
        homing: state.homing,
        flak: state.flak,
        beam: false,
      });
    }
  }
  state.fireCooldown = state.laser ? 0.62 : 0.45;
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

/** Kills invaders and their bullets inside a circle around the ship, and starts the ring. */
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
      state.mothership.hp -= 3;
      state.score += 30;
      if (state.mothership.hp <= 0) {
        state.score += state.mothership.boss ? 400 : 100;
        state.mothership = null;
      }
    }
  }
  state.shots = state.shots.filter((shot) => shot.kind !== "alien" || !inPulse(state, shot.x, shot.y));
}

function hurtAlien(alien: Alien, times = 1): boolean {
  let killed = false;
  for (let i = 0; i < times && alien.alive; i++) {
    if (alien.shield > 0) {
      alien.shield -= 1;
      continue;
    }
    alien.hp -= 1;
    if (alien.hp <= 0) {
      alien.alive = false;
      killed = true;
    }
  }
  return killed;
}

function splash(state: InvaderState, x: number, y: number, origin: Alien) {
  for (const other of state.aliens) {
    if (!other.alive || other === origin) continue;
    const box = alienBox(state, other);
    const dx = box.x + box.w / 2 - x;
    const dy = box.y + box.h / 2 - y;
    if (dx * dx + dy * dy > 36 * 36) continue;
    if (hurtAlien(other, 1)) state.score += 10;
  }
}

function nearestTarget(state: InvaderState, x: number, y: number): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (const alien of state.aliens) {
    if (!alien.alive) continue;
    const box = alienBox(state, alien);
    const tx = box.x + box.w / 2;
    const ty = box.y + box.h / 2;
    const d = (tx - x) * (tx - x) + (ty - y) * (ty - y);
    if (d < bestD) {
      bestD = d;
      best = { x: tx, y: ty };
    }
  }
  if (state.mothership && state.mothership.hp > 0) {
    const box = mothershipBox(state.mothership);
    const tx = box.x + box.w / 2;
    const ty = box.y + box.h / 2;
    const d = (tx - x) * (tx - x) + (ty - y) * (ty - y);
    if (d < bestD) best = { x: tx, y: ty };
  }
  return best;
}

function steerHoming(state: InvaderState) {
  for (const shot of state.shots) {
    if (shot.kind !== "player" || !shot.homing || shot.beam) continue;
    const target = nearestTarget(state, shot.x, shot.y);
    if (!target) continue;
    const dx = target.x - shot.x;
    const dy = target.y - shot.y;
    const len = Math.hypot(dx, dy) || 1;
    shot.vx = shot.vx * 0.65 + (dx / len) * 90 * 0.35;
    shot.vy = shot.vy * 0.65 + (dy / len) * 160 * 0.35;
  }
}

function alienVolley(state: InvaderState, x: number, y: number) {
  const guns = state.alienGuns;
  for (let i = 0; i < guns; i++) {
    const vx = (i - (guns - 1) / 2) * 16;
    state.shots.push({ x, y, vx, vy: state.alienShotSpeed, kind: "alien", pierce: 0, damage: 1 });
  }
}

/**
 * Advances the run. `rng` picks which column fires and which power-ups are offered.
 * A lost ship stays lost. A cleared wave waits until `choosePower`.
 */
export function tickInvaders(prev: InvaderState, dt: number, input: InvaderInput, rng: () => number = Math.random): InvaderState {
  if (prev.status !== "play" || dt <= 0) return prev;
  let state = copyState(prev);
  movePlayer(state, dt, input);

  if (state.pulseCharges >= state.pulseMax) state.pulseRegenTimer = 0;
  else {
    state.pulseRegenTimer += dt;
    while (state.pulseRegenTimer >= state.pulseRegenEvery && state.pulseCharges < state.pulseMax) {
      state.pulseRegenTimer -= state.pulseRegenEvery;
      state.pulseCharges += 1;
    }
  }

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
    const speed = state.mothership.boss ? 16 : 28;
    state.mothership.x += state.mothership.dir * speed * dt;
    if (state.mothership.x > FIELD_W - state.mothership.w - MARGIN) state.mothership.dir = -1;
    if (state.mothership.x < MARGIN) state.mothership.dir = 1;
    state.mothership.fire -= dt;
    if (state.mothership.fire <= 0) {
      state.mothership.fire = Math.max(0.7, 1.25 - state.wave * 0.02);
      const originX = state.mothership.x + Math.floor(state.mothership.w / 2);
      const originY = state.mothership.y + state.mothership.h;
      if (state.mothership.boss) {
        for (let i = 0; i < 5; i++) {
          state.shots.push({ x: originX, y: originY, vx: (i - 2) * 22, vy: 48, kind: "alien", pierce: 0, damage: 1 });
        }
        const ship = playerBox(state);
        const dx = ship.x + ship.w / 2 - originX;
        const dy = ship.y - originY;
        const len = Math.hypot(dx, dy) || 1;
        state.shots.push({ x: originX, y: originY, vx: (dx / len) * 36, vy: (dy / len) * 52, kind: "alien", pierce: 0, damage: 1 });
      } else {
        state.shots.push({ x: originX, y: originY, vx: 0, vy: state.alienShotSpeed, kind: "alien", pierce: 0, damage: 1 });
      }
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
        alienVolley(state, box.x + Math.floor(box.w / 2), box.y + box.h);
      }
    }
  }

  steerHoming(state);
  state.shots = state.shots
    .map((shot) => (shot.beam ? shot : { ...shot, x: shot.x + shot.vx * dt, y: shot.y + shot.vy * dt }))
    .filter((shot) => shot.beam || (shot.y > -SHOT_H && shot.y < FIELD_H + 8 && shot.x > -20 && shot.x < FIELD_W + 20));

  for (const shot of state.shots) {
    if (!shot.beam || shot.kind !== "player") continue;
    shot.life = (shot.life ?? 0) - dt;
    if (state.mothership && state.mothership.hp > 0 && !shot.struck?.includes("boss")) {
      const box = mothershipBox(state.mothership);
      if (shot.x >= box.x - 1 && shot.x <= box.x + box.w) {
        shot.struck = [...(shot.struck ?? []), "boss"];
        state.mothership.hp -= shot.damage ?? 1;
        state.score += 20;
        if (state.mothership.hp <= 0) {
          state.score += 400;
          state.mothership = null;
        }
      }
    }
    for (const alien of state.aliens) {
      if (!alien.alive) continue;
      const key = `${alien.col}:${alien.row}`;
      if (shot.struck?.includes(key)) continue;
      const box = alienBox(state, alien);
      if (shot.x < box.x - 1 || shot.x > box.x + box.w) continue;
      shot.struck = [...(shot.struck ?? []), key];
      const killed = hurtAlien(alien, shot.damage ?? 1);
      if (killed) state.score += 10;
      if (shot.flak) splash(state, box.x + box.w / 2, box.y + box.h / 2, alien);
    }
  }
  state.shots = state.shots.filter((shot) => !shot.beam || (shot.life ?? 0) > 0);

  const spent = new Set<Shot>();
  for (const shot of state.shots) {
    if (shot.kind !== "player" || shot.beam || spent.has(shot)) continue;
    const shotBox = { x: shot.x, y: shot.y, w: SHOT_W, h: SHOT_H };
    if (state.mothership && state.mothership.hp > 0 && hits(shotBox, mothershipBox(state.mothership))) {
      state.mothership.hp -= shot.damage ?? 1;
      state.score += 20;
      if (state.mothership.hp <= 0) {
        state.score += state.mothership.boss ? 400 : 100;
        state.mothership = null;
      }
      spent.add(shot);
      continue;
    }
    for (const alien of state.aliens) {
      if (!alien.alive || spent.has(shot)) continue;
      if (!hits(shotBox, alienBox(state, alien))) continue;
      const box = alienBox(state, alien);
      if (hurtAlien(alien, shot.damage ?? 1)) state.score += 10;
      if (shot.flak) splash(state, box.x + box.w / 2, box.y + box.h / 2, alien);
      spent.add(shot);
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
