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
  | "fall"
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
  | "zoomies"
  | "machine"
  | "step"
  | "open"
  | "close";

export const SOUND_KEY = "tpr.sound";
export const MASTER_GAIN = 0.16;
/** The quietest a sound may repeat (ms): typing ticks and footsteps never pile up. */
export const MIN_GAP_MS: Partial<Record<SoundName, number>> = { type: 34, key: 25, step: 120, fall: 90, click: 40 };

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
  // Letters dropping: a falling whistle with a patter.
  fall: { tones: [{ type: "triangle", from: 1100, to: 140, dur: 0.45, gain: 0.05 }], noise: [{ at: 0.1, dur: 0.3, gain: 0.04, filter: "highpass", freq: 3000 }] },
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
  // A purr: a low, buzzing rumble.
  purr: { tones: [{ type: "sawtooth", from: 46, to: 40, dur: 0.75, gain: 0.05 }], noise: [{ dur: 0.75, gain: 0.05, filter: "lowpass", freq: 180 }] },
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
