"use client";

/**
 * Retro sound effects, synthesised with WebAudio: no audio files, nothing to license. Quiet by design.
 * Sound is on by default; the browser only lets it start after the first key, tap or click, so the
 * context is created then. The mute toggle is saved in localStorage and silences everything.
 */

export type SoundName =
  | "type"
  | "key"
  | "glitch"
  | "check"
  | "uncheck"
  | "subscribe"
  | "tick"
  | "click"
  | "light-on"
  | "light-off"
  | "push"
  | "cassette-pick"
  | "cassette-in"
  | "eject"
  | "portal"
  | "hatch"
  | "vent"
  | "purr"
  | "purr-short"
  | "purr-long"
  | "purr-deep"
  | "meow"
  | "chirp"
  | "push-fast"
  | "zoomies"
  | "machine"
  | "step"
  | "open"
  | "close"
  | "pad"
  | "elevator"
  | "ding"
  | "deny"
  | "zap"
  | "boom"
  | "pulse"
  | "powerup"
  | "constellation"
  | "log-keep";

export const SOUND_KEY = "tpr.sound";
export const MASTER_GAIN = 0.16;
/** The quietest a sound may repeat (ms): typing ticks and footsteps never pile up. */
export const MIN_GAP_MS: Partial<Record<SoundName, number>> = { type: 34, key: 25, step: 120, tick: 45, click: 40, pad: 50, zap: 70, boom: 90 };

type Store = Pick<Storage, "getItem" | "setItem">;

export function readMuted(store: Store | null | undefined): boolean {
  try {
    return store?.getItem(SOUND_KEY) === "muted";
  } catch {
    return false;
  }
}

export function writeMuted(store: Store | null | undefined, muted: boolean) {
  try {
    store?.setItem(SOUND_KEY, muted ? "muted" : "on");
  } catch {
    // Private mode or storage full: the toggle still works for this visit.
  }
}

/** Should a sound play now, given when it last played? */
export function allowed(name: SoundName, now: number, last: Map<SoundName, number>): boolean {
  const gap = MIN_GAP_MS[name] ?? 0;
  const before = last.get(name);
  if (before !== undefined && now - before < gap) return false;
  last.set(name, now);
  return true;
}

type Tone = { type: OscillatorType; from: number; to?: number; at?: number; dur: number; gain: number };
type Noise = { at?: number; dur: number; gain: number; filter: BiquadFilterType; freq: number; q?: number; to?: number };

/** Each sound as a few tones and noise bursts. */
export const RECIPES: Record<SoundName, { tones?: Tone[]; noise?: Noise[] }> = {
  // A teletype tick as the terminal types.
  type: { tones: [{ type: "square", from: 1900, to: 1500, dur: 0.012, gain: 0.05 }] },
  // A soft keyboard key.
  key: { noise: [{ dur: 0.02, gain: 0.12, filter: "bandpass", freq: 2600, q: 1.2 }], tones: [{ type: "triangle", from: 240, dur: 0.02, gain: 0.05 }] },
  // A burst of digital static that wobbles in pitch.
  glitch: {
    noise: [{ dur: 0.16, gain: 0.14, filter: "bandpass", freq: 1800, q: 0.7, to: 600 }],
    tones: [
      { type: "square", from: 220, to: 1760, dur: 0.05, gain: 0.04 },
      { type: "square", from: 1320, to: 180, at: 0.06, dur: 0.07, gain: 0.035 },
    ],
  },
  check: { tones: [{ type: "square", from: 660, dur: 0.035, gain: 0.05 }, { type: "square", from: 990, at: 0.035, dur: 0.05, gain: 0.05 }] },
  uncheck: { tones: [{ type: "square", from: 760, dur: 0.035, gain: 0.045 }, { type: "square", from: 500, at: 0.035, dur: 0.05, gain: 0.045 }] },
  // A rising three-note confirm.
  subscribe: {
    tones: [
      { type: "square", from: 523, dur: 0.07, gain: 0.05 },
      { type: "square", from: 659, at: 0.07, dur: 0.07, gain: 0.05 },
      { type: "square", from: 784, at: 0.14, dur: 0.14, gain: 0.05 },
    ],
  },
  // One letter leaving the screen: a very quiet, very short tick.
  tick: { tones: [{ type: "square", from: 2600, dur: 0.006, gain: 0.012 }] },
  click: { tones: [{ type: "square", from: 1250, dur: 0.008, gain: 0.04 }], noise: [{ dur: 0.012, gain: 0.05, filter: "highpass", freq: 2500 }] },
  // A wall switch: a crisp snap and a little thump.
  "light-on": { noise: [{ dur: 0.012, gain: 0.2, filter: "highpass", freq: 2200 }], tones: [{ type: "sine", from: 170, to: 120, dur: 0.04, gain: 0.12 }] },
  "light-off": { noise: [{ dur: 0.012, gain: 0.18, filter: "highpass", freq: 1700 }], tones: [{ type: "sine", from: 130, to: 90, dur: 0.045, gain: 0.12 }] },
  // The beanbag dragged a step: a short scrape and a soft thud.
  push: { noise: [{ dur: 0.17, gain: 0.16, filter: "lowpass", freq: 520, to: 260 }], tones: [{ type: "sine", from: 90, to: 55, at: 0.13, dur: 0.08, gain: 0.14 }] },
  "cassette-pick": { noise: [{ dur: 0.03, gain: 0.08, filter: "bandpass", freq: 1500, q: 2 }], tones: [{ type: "triangle", from: 420, dur: 0.03, gain: 0.04 }] },
  // Into the deck: a clunk, then the motor whirs up.
  "cassette-in": {
    noise: [{ dur: 0.06, gain: 0.2, filter: "lowpass", freq: 380 }],
    tones: [
      { type: "sine", from: 95, to: 70, dur: 0.08, gain: 0.16 },
      { type: "sawtooth", from: 70, to: 150, at: 0.18, dur: 0.55, gain: 0.03 },
    ],
  },
  eject: { noise: [{ dur: 0.05, gain: 0.14, filter: "lowpass", freq: 500 }], tones: [{ type: "square", from: 300, to: 200, dur: 0.06, gain: 0.04 }] },
  // A shimmering rise.
  portal: {
    tones: [
      { type: "sine", from: 392, to: 784, dur: 0.6, gain: 0.05 },
      { type: "sine", from: 588, to: 1176, at: 0.08, dur: 0.6, gain: 0.035 },
      { type: "triangle", from: 98, dur: 0.7, gain: 0.04 },
    ],
  },
  // A plank sliding over the floor.
  hatch: { noise: [{ dur: 0.38, gain: 0.14, filter: "lowpass", freq: 700, to: 300 }], tones: [{ type: "sine", from: 80, at: 0.34, dur: 0.08, gain: 0.12 }] },
  // A metal cover coming off: two clanks and a rattle.
  vent: {
    tones: [
      { type: "square", from: 310, to: 260, dur: 0.05, gain: 0.05 },
      { type: "square", from: 470, to: 380, at: 0.09, dur: 0.07, gain: 0.04 },
    ],
    noise: [{ at: 0.05, dur: 0.18, gain: 0.08, filter: "bandpass", freq: 3200, q: 3 }],
  },
  // Purrs: a low rumble in soft pulses, like breathing in and out. Four of them, different lengths and pitches.
  purr: { tones: [{ type: "sawtooth", from: 46, to: 41, at: 0.0, dur: 0.066, gain: 0.05 }, { type: "sawtooth", from: 46, to: 41, at: 0.095, dur: 0.066, gain: 0.05 }, { type: "sawtooth", from: 46, to: 41, at: 0.19, dur: 0.066, gain: 0.05 }, { type: "sawtooth", from: 46, to: 41, at: 0.285, dur: 0.066, gain: 0.05 }, { type: "sawtooth", from: 46, to: 41, at: 0.38, dur: 0.066, gain: 0.05 }, { type: "sawtooth", from: 46, to: 41, at: 0.475, dur: 0.066, gain: 0.05 }, { type: "sawtooth", from: 46, to: 41, at: 0.57, dur: 0.066, gain: 0.05 }, { type: "sawtooth", from: 46, to: 41, at: 0.665, dur: 0.066, gain: 0.05 }], noise: [{ dur: 0.76, gain: 0.05, filter: "lowpass", freq: 180 }] },
  "purr-short": { tones: [{ type: "sawtooth", from: 52, to: 47, at: 0.0, dur: 0.059, gain: 0.05 }, { type: "sawtooth", from: 52, to: 47, at: 0.085, dur: 0.059, gain: 0.05 }, { type: "sawtooth", from: 52, to: 47, at: 0.17, dur: 0.059, gain: 0.05 }, { type: "sawtooth", from: 52, to: 47, at: 0.255, dur: 0.059, gain: 0.05 }], noise: [{ dur: 0.34, gain: 0.05, filter: "lowpass", freq: 200 }] },
  "purr-long": { tones: [{ type: "sawtooth", from: 43, to: 39, at: 0.0, dur: 0.07, gain: 0.045 }, { type: "sawtooth", from: 43, to: 39, at: 0.1, dur: 0.07, gain: 0.045 }, { type: "sawtooth", from: 43, to: 39, at: 0.2, dur: 0.07, gain: 0.045 }, { type: "sawtooth", from: 43, to: 39, at: 0.3, dur: 0.07, gain: 0.045 }, { type: "sawtooth", from: 43, to: 39, at: 0.4, dur: 0.07, gain: 0.045 }, { type: "sawtooth", from: 43, to: 39, at: 0.5, dur: 0.07, gain: 0.045 }, { type: "sawtooth", from: 43, to: 39, at: 0.6, dur: 0.07, gain: 0.045 }, { type: "sawtooth", from: 43, to: 39, at: 0.7, dur: 0.07, gain: 0.045 }, { type: "sawtooth", from: 43, to: 39, at: 0.8, dur: 0.07, gain: 0.045 }, { type: "sawtooth", from: 43, to: 39, at: 0.9, dur: 0.07, gain: 0.045 }, { type: "sawtooth", from: 43, to: 39, at: 1.0, dur: 0.07, gain: 0.045 }, { type: "sawtooth", from: 43, to: 39, at: 1.1, dur: 0.07, gain: 0.045 }, { type: "sawtooth", from: 43, to: 39, at: 1.2, dur: 0.07, gain: 0.045 }, { type: "sawtooth", from: 43, to: 39, at: 1.3, dur: 0.07, gain: 0.045 }], noise: [{ dur: 1.4, gain: 0.05, filter: "lowpass", freq: 170 }] },
  "purr-deep": { tones: [{ type: "sawtooth", from: 36, to: 32, at: 0.0, dur: 0.084, gain: 0.06 }, { type: "sawtooth", from: 36, to: 32, at: 0.12, dur: 0.084, gain: 0.06 }, { type: "sawtooth", from: 36, to: 32, at: 0.24, dur: 0.084, gain: 0.06 }, { type: "sawtooth", from: 36, to: 32, at: 0.36, dur: 0.084, gain: 0.06 }, { type: "sawtooth", from: 36, to: 32, at: 0.48, dur: 0.084, gain: 0.06 }, { type: "sawtooth", from: 36, to: 32, at: 0.6, dur: 0.084, gain: 0.06 }, { type: "sawtooth", from: 36, to: 32, at: 0.72, dur: 0.084, gain: 0.06 }, { type: "sawtooth", from: 36, to: 32, at: 0.84, dur: 0.084, gain: 0.06 }, { type: "sawtooth", from: 36, to: 32, at: 0.96, dur: 0.084, gain: 0.06 }], noise: [{ dur: 1.08, gain: 0.055, filter: "lowpass", freq: 140 }] },
  // A small, soft meow: up, then down.
  meow: {
    tones: [
      { type: "triangle", from: 520, to: 820, dur: 0.14, gain: 0.05 },
      { type: "triangle", from: 820, to: 430, at: 0.13, dur: 0.24, gain: 0.045 },
      { type: "sine", from: 1040, to: 860, at: 0.1, dur: 0.18, gain: 0.012 },
    ],
  },
  // A happy chirrup: two quick rising trills.
  chirp: {
    tones: [
      { type: "triangle", from: 700, to: 1250, dur: 0.06, gain: 0.045 },
      { type: "triangle", from: 760, to: 1400, at: 0.09, dur: 0.07, gain: 0.04 },
    ],
  },
  // The beanbag picking up speed: a quick whoosh and a rising scrape.
  "push-fast": {
    noise: [{ dur: 0.32, gain: 0.12, filter: "bandpass", freq: 500, q: 1.2, to: 1600 }],
    tones: [{ type: "triangle", from: 180, to: 420, dur: 0.28, gain: 0.04 }],
  },
  // Zoomies: quick rising chirps and scampering.
  zoomies: {
    tones: [0, 0.09, 0.18, 0.27, 0.36].map((at, i) => ({ type: "square" as OscillatorType, from: 600 + i * 120, to: 1400 + i * 160, at, dur: 0.05, gain: 0.03 })),
    noise: [{ dur: 0.5, gain: 0.05, filter: "bandpass", freq: 2000, q: 1.5 }],
  },
  // An arcade cabinet's greeting bleep.
  machine: { tones: [{ type: "square", from: 880, dur: 0.05, gain: 0.04 }, { type: "square", from: 1320, at: 0.06, dur: 0.07, gain: 0.04 }] },
  // A footstep, barely there.
  step: { noise: [{ dur: 0.02, gain: 0.03, filter: "lowpass", freq: 500 }] },
  open: { tones: [{ type: "triangle", from: 520, to: 780, dur: 0.06, gain: 0.04 }] },
  close: { tones: [{ type: "triangle", from: 700, to: 460, dur: 0.06, gain: 0.04 }] },
  // A chunky key on the elevator pad: lower and rounder than a keyboard key.
  pad: { tones: [{ type: "square", from: 440, dur: 0.045, gain: 0.05 }], noise: [{ dur: 0.015, gain: 0.06, filter: "highpass", freq: 2000 }] },
  // The car hums: the doors meet and the motor winds up for the ride.
  elevator: {
    tones: [
      { type: "sine", from: 72, to: 52, dur: 0.1, gain: 0.14 },
      { type: "sawtooth", from: 55, to: 110, at: 0.16, dur: 0.85, gain: 0.03 },
    ],
    noise: [{ at: 0.1, dur: 0.85, gain: 0.04, filter: "lowpass", freq: 300 }],
  },
  // A polite elevator chime: two notes, doors about to open.
  ding: { tones: [{ type: "sine", from: 988, dur: 0.12, gain: 0.05 }, { type: "sine", from: 1319, at: 0.12, dur: 0.3, gain: 0.04 }] },
  // The pad refuses: a flat little buzz, nothing moves.
  deny: { tones: [{ type: "square", from: 160, dur: 0.16, gain: 0.05 }, { type: "square", from: 110, at: 0.02, dur: 0.16, gain: 0.04 }] },
  // A shot leaving the little ship.
  zap: { tones: [{ type: "square", from: 1600, to: 300, dur: 0.08, gain: 0.035 }] },
  // An invader bursting into pixels.
  boom: { noise: [{ dur: 0.18, gain: 0.16, filter: "lowpass", freq: 900, to: 200 }], tones: [{ type: "square", from: 140, to: 60, dur: 0.12, gain: 0.05 }] },
  // The pulse: a ring sweeping out across the field.
  pulse: { noise: [{ dur: 0.4, gain: 0.1, filter: "bandpass", freq: 600, q: 1, to: 2400 }], tones: [{ type: "sine", from: 220, to: 880, dur: 0.35, gain: 0.04 }] },
  // A power picked from the cabinet's menu: a small rising fanfare.
  powerup: {
    tones: [
      { type: "triangle", from: 523, dur: 0.06, gain: 0.05 },
      { type: "triangle", from: 659, at: 0.06, dur: 0.06, gain: 0.05 },
      { type: "triangle", from: 784, at: 0.12, dur: 0.06, gain: 0.05 },
      { type: "triangle", from: 1047, at: 0.18, dur: 0.12, gain: 0.05 },
    ],
  },
  // A constellation lighting: two soft stars, far away.
  constellation: { tones: [{ type: "sine", from: 1047, dur: 0.1, gain: 0.03 }, { type: "sine", from: 1568, at: 0.1, dur: 0.25, gain: 0.025 }] },
  // A log kept in the pocket: a tidy archival chime.
  "log-keep": { tones: [{ type: "triangle", from: 659, dur: 0.06, gain: 0.045 }, { type: "triangle", from: 988, at: 0.07, dur: 0.12, gain: 0.045 }] },
};

class SoundManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private last = new Map<SoundName, number>();
  private hum: { osc: OscillatorNode; gain: GainNode } | null = null;
  private humWanted = false;
  private listeners = new Set<() => void>();
  muted = false;

  constructor() {
    if (typeof window !== "undefined") this.muted = readMuted(window.localStorage);
  }

  /** Called on the first key, tap or click: the browser now allows sound. */
  unlock() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : MASTER_GAIN;
      this.master.connect(this.ctx.destination);
      const length = Math.floor(this.ctx.sampleRate * 0.8);
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    this.syncHum();
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (typeof window !== "undefined") writeMuted(window.localStorage, muted);
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : MASTER_GAIN, this.ctx.currentTime, 0.01);
    this.listeners.forEach((listener) => listener());
  }

  /** A very low hum while in the room. */
  setHum(on: boolean) {
    this.humWanted = on;
    this.syncHum();
  }

  private syncHum() {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    if (this.humWanted && !this.hum) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = 55;
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(0.035, ctx.currentTime, 0.6);
      osc.connect(gain).connect(this.master);
      osc.start();
      this.hum = { osc, gain };
    } else if (!this.humWanted && this.hum) {
      const { osc, gain } = this.hum;
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      osc.stop(ctx.currentTime + 1);
      this.hum = null;
    }
  }

  play(name: SoundName, options: { pitch?: number } = {}) {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || this.muted || ctx.state !== "running") return;
    if (!allowed(name, performance.now(), this.last)) return;
    const recipe = RECIPES[name];
    const now = ctx.currentTime + 0.005;
    const pitch = options.pitch ?? 1;
    for (const tone of recipe.tones ?? []) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + (tone.at ?? 0);
      osc.type = tone.type;
      osc.frequency.setValueAtTime(tone.from * pitch, start);
      if (tone.to) osc.frequency.exponentialRampToValueAtTime(tone.to * pitch, start + tone.dur);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(tone.gain, start + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + tone.dur);
      osc.connect(gain).connect(master);
      osc.start(start);
      osc.stop(start + tone.dur + 0.02);
    }
    for (const burst of recipe.noise ?? []) {
      if (!this.noiseBuffer) break;
      const src = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const start = now + (burst.at ?? 0);
      src.buffer = this.noiseBuffer;
      src.loop = true;
      filter.type = burst.filter;
      filter.frequency.setValueAtTime(burst.freq, start);
      if (burst.to) filter.frequency.exponentialRampToValueAtTime(burst.to, start + burst.dur);
      filter.Q.value = burst.q ?? 0.8;
      gain.gain.setValueAtTime(burst.gain, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + burst.dur);
      src.connect(filter).connect(gain).connect(master);
      src.start(start, Math.random() * 0.3);
      src.stop(start + burst.dur + 0.02);
    }
  }
}

export const sound = new SoundManager();

/** What Pixel says when petted: mostly purrs, of different lengths and pitches, sometimes a meow or a chirp. */
export const PET_SOUNDS: readonly SoundName[] = ["purr", "purr-short", "purr-long", "purr-deep", "meow", "chirp"];

/** A pet sound, never the same one twice in a row. */
export function nextPetSound(last: SoundName | null, rand: () => number): SoundName {
  const pool = [...new Set(PET_SOUNDS)].filter((name) => name !== last);
  // Purrs are twice as likely as a meow or a chirp.
  const weighted = pool.flatMap((name) => (name.startsWith("purr") ? [name, name] : [name]));
  return weighted[Math.min(weighted.length - 1, Math.floor(rand() * weighted.length))] ?? "purr";
}
