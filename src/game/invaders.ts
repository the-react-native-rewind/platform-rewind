/**
 * A full invaders game: waves, return fire, and a bonus ship. No canvas here, so the rules
 * can be tested without a browser. Drawing lives in the fullscreen cabinet.
 */

export const FIELD_W = 192;
export const FIELD_H = 144;
export const PLAYER_W = 12;
export const PLAYER_H = 6;
export const PLAYER_Y = 128;
const PLAYER_SPEED = 78;
const MARGIN = 4;

const ALIEN_W = 10;
const ALIEN_H = 8;
const COLS = 6;
const PITCH_X = 16;
const PITCH_Y = 12;
const FORM_X = 18;
const DROP = 6;

const SHOT_W = 2;
const SHOT_H = 4;
const SHOT_SPEED = 120;
const FIRE_COOLDOWN = 0.32;
const BONUS_W = 16;
const BONUS_H = 6;
const REST = 1.5;

export type Shot = { x: number; y: number; vy: number; kind: "player" | "alien" };
export type Alien = { col: number; row: number; alive: boolean };
export type Bonus = { x: number; y: number; dir: 1 | -1; w: number; h: number };

export type InvaderState = {
  playerX: number;
  formation: { x: number; y: number; dir: 1 | -1 };
  aliens: Alien[];
  shots: Shot[];
  march: number;
  alienFire: number;
  fireCooldown: number;
  score: number;
  lives: number;
  frame: number;
  wave: number;
  rest: number;
  bonus: Bonus | null;
  bonusTimer: number;
  marchEvery: number;
  fireEvery: number;
  alienShotSpeed: number;
  stepX: number;
  bonusEvery: number;
  status: "play" | "rest" | "lost";
};

export type InvaderInput = { left: boolean; right: boolean; fire: boolean };

export type Box = { x: number; y: number; w: number; h: number };

/** Later waves march faster, shoot sooner, and send the bonus ship more often. */
function tune(wave: number) {
  return {
    rows: Math.min(5, 2 + wave),
    formY: 16 + Math.min(8, (wave - 1) * 2),
    marchEvery: Math.max(0.16, 0.48 - (wave - 1) * 0.06),
    fireEvery: Math.max(0.4, 1.35 - (wave - 1) * 0.16),
    alienShotSpeed: 52 + (wave - 1) * 10,
    stepX: Math.min(8, 4 + (wave - 1)),
    bonusEvery: wave < 2 ? 0 : Math.max(3.2, 8 - (wave - 2) * 0.7),
  };
}

function beginWave(prev: InvaderState, wave: number): InvaderState {
  const next = tune(wave);
  const aliens: Alien[] = [];
  for (let row = 0; row < next.rows; row++) {
    for (let col = 0; col < COLS; col++) aliens.push({ col, row, alive: true });
  }
  return {
    ...prev,
    wave,
    rest: 0,
    status: "play",
    aliens,
    shots: [],
    formation: { x: FORM_X, y: next.formY, dir: 1 },
    march: 0,
    frame: 0,
    alienFire: 0.5,
    fireCooldown: 0,
    bonus: null,
    bonusTimer: 0,
    marchEvery: next.marchEvery,
    fireEvery: next.fireEvery,
    alienShotSpeed: next.alienShotSpeed,
    stepX: next.stepX,
    bonusEvery: next.bonusEvery,
  };
}

export function createInvaders(): InvaderState {
  return beginWave(
    {
      playerX: Math.round(FIELD_W / 2 - PLAYER_W / 2),
      formation: { x: FORM_X, y: 18, dir: 1 },
      aliens: [],
      shots: [],
      march: 0,
      alienFire: 0,
      fireCooldown: 0,
      score: 0,
      lives: 3,
      frame: 0,
      wave: 1,
      rest: 0,
      bonus: null,
      bonusTimer: 0,
      marchEvery: 0.48,
      fireEvery: 1.35,
      alienShotSpeed: 52,
      stepX: 4,
      bonusEvery: 0,
      status: "play",
    },
    1,
  );
}

export function alienBox(state: InvaderState, alien: Alien): Box {
  return {
    x: state.formation.x + alien.col * PITCH_X,
    y: state.formation.y + alien.row * PITCH_Y,
    w: ALIEN_W,
    h: ALIEN_H,
  };
}

export function bonusBox(bonus: Bonus): Box {
  return { x: bonus.x, y: bonus.y, w: bonus.w, h: bonus.h };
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

function movePlayer(state: InvaderState, dt: number, input: InvaderInput) {
  const minX = MARGIN;
  const maxX = FIELD_W - MARGIN - PLAYER_W;
  let dx = 0;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  state.playerX = Math.round(Math.min(maxX, Math.max(minX, state.playerX + dx * PLAYER_SPEED * dt)));
}

/** One step of the formation: sideways, or down and back when it meets a wall. */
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

function copyState(prev: InvaderState): InvaderState {
  return {
    ...prev,
    aliens: prev.aliens.map((alien) => ({ ...alien })),
    shots: prev.shots.map((shot) => ({ ...shot })),
    formation: { ...prev.formation },
    bonus: prev.bonus ? { ...prev.bonus } : null,
  };
}

/**
 * Advances the cabinet. `rng` picks which column fires; tests pass a fixed one.
 * Clearing a wave rests, then starts a harder one. A lost ship stays lost.
 */
export function tickInvaders(prev: InvaderState, dt: number, input: InvaderInput, rng: () => number = Math.random): InvaderState {
  if (prev.status === "lost" || dt <= 0) return prev;
  if (prev.status === "rest") {
    const state = copyState(prev);
    movePlayer(state, dt, input);
    state.rest -= dt;
    if (state.rest <= 0) return beginWave(state, state.wave + 1);
    return state;
  }

  let state = copyState(prev);
  movePlayer(state, dt, input);

  state.fireCooldown = Math.max(0, state.fireCooldown - dt);
  const playerShot = state.shots.some((shot) => shot.kind === "player");
  if (input.fire && state.fireCooldown <= 0 && !playerShot) {
    const ship = playerBox(state);
    state.shots.push({ x: ship.x + Math.floor(ship.w / 2) - 1, y: ship.y - SHOT_H, vy: -SHOT_SPEED, kind: "player" });
    state.fireCooldown = FIRE_COOLDOWN;
  }

  state.march += dt;
  let steps = 0;
  while (state.march >= state.marchEvery && steps < 4) {
    state.march -= state.marchEvery;
    state = march(state);
    steps += 1;
  }

  if (state.bonusEvery > 0 && !state.bonus) {
    state.bonusTimer += dt;
    if (state.bonusTimer >= state.bonusEvery) {
      state.bonusTimer = 0;
      state.bonus = { x: -BONUS_W, y: 4, dir: 1, w: BONUS_W, h: BONUS_H };
    }
  }
  if (state.bonus) {
    const speed = 32 + state.wave * 6;
    state.bonus = { ...state.bonus, x: state.bonus.x + state.bonus.dir * speed * dt };
    if (state.bonus.x > FIELD_W + 2) state.bonus = null;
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
        state.shots.push({ x: box.x + Math.floor(box.w / 2), y: box.y + box.h, vy: state.alienShotSpeed, kind: "alien" });
      }
    }
  }

  state.shots = state.shots
    .map((shot) => ({ ...shot, y: shot.y + shot.vy * dt }))
    .filter((shot) => shot.y > -SHOT_H && shot.y < FIELD_H);

  const spent = new Set<Shot>();
  for (const shot of state.shots) {
    if (shot.kind !== "player" || spent.has(shot)) continue;
    const shotBox = { x: shot.x, y: shot.y, w: SHOT_W, h: SHOT_H };
    if (state.bonus && hits(shotBox, bonusBox(state.bonus))) {
      state.score += 100;
      state.bonus = null;
      spent.add(shot);
      continue;
    }
    for (const alien of state.aliens) {
      if (!alien.alive) continue;
      if (!hits(shotBox, alienBox(state, alien))) continue;
      alien.alive = false;
      state.score += 10;
      spent.add(shot);
      break;
    }
  }
  const ship = playerBox(state);
  for (const shot of state.shots) {
    if (shot.kind !== "alien" || spent.has(shot)) continue;
    if (!hits({ x: shot.x, y: shot.y, w: SHOT_W, h: SHOT_H }, ship)) continue;
    spent.add(shot);
    state.lives -= 1;
  }
  state.shots = state.shots.filter((shot) => !spent.has(shot));

  const landed = alive(state).some((alien) => alienBox(state, alien).y + ALIEN_H >= PLAYER_Y);
  if (state.lives <= 0 || landed) state.status = "lost";
  else if (alive(state).length === 0) {
    state.status = "rest";
    state.rest = REST;
  }
  return state;
}
