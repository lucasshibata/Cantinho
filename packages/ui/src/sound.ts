"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Tiny synthesizer (Web Audio, no asset files): every cue is a list of notes.
 * Games with recorded sounds play audio files instead (`SoundClip`, `playClip`).
 * Shared by the web app (host/lobby sounds) and by the games (host.tsx / controller.tsx).
 */
export type SoundCue =
  | "join"
  | "start"
  | "scoreboard"
  | "tap"
  | "card"
  | "whoosh"
  | "match"
  | "wrong"
  | "win"
  | "lose"
  | "dice"
  | "levelUp"
  | "levelDown"
  | "death"
  | "coin"
  | "turn"
  | "curse"
  | "door"
  | "hit"
  | "point"
  | "serve"
  | "bounce"
  | "roll"
  | "pins"
  | "strike"
  | "splash"
  | "sizzle"
  | "frost"
  | "flare"
  | "bubbles"
  | "crack"
  | "charge"
  | "eruption"
  | "tsunami"
  | "blizzard"
  | "globe"
  | "plim"
  | "suspense"
  | "prize";

interface Note {
  /** Pitch in Hz (for `noise`, the center of the filter). */
  freq: number;
  start: number;
  duration: number;
  type?: OscillatorType;
  /** Glides to this pitch by the end of the note. */
  slideTo?: number;
  volume?: number;
  /** White noise through a band-pass filter instead of an oscillator. */
  noise?: boolean;
}

const rise = (freqs: number[], step: number, type: OscillatorType, last = 0.3): Note[] =>
  freqs.map((freq, i) => ({
    freq,
    start: i * step,
    duration: i === freqs.length - 1 ? last : step,
    type,
  }));

export const cues: Record<SoundCue, readonly Note[]> = {
  join: [
    { freq: 660, start: 0, duration: 0.09, type: "triangle" },
    { freq: 990, start: 0.09, duration: 0.14, type: "triangle" },
  ],
  start: rise([392, 523, 659, 784], 0.12, "square").map((note) => ({ ...note, volume: 0.07 })),
  scoreboard: rise([523, 659, 784, 1046], 0.14, "triangle", 0.4),
  tap: [{ freq: 700, start: 0, duration: 0.05, type: "triangle", volume: 0.12 }],
  card: [
    { freq: 2400, start: 0, duration: 0.07, noise: true, volume: 0.22 },
    { freq: 220, start: 0.02, duration: 0.08, type: "sine", slideTo: 140, volume: 0.2 },
  ],
  whoosh: [{ freq: 900, start: 0, duration: 0.28, noise: true, volume: 0.14 }],
  match: [
    { freq: 784, start: 0, duration: 0.09, type: "triangle" },
    { freq: 1175, start: 0.08, duration: 0.18, type: "triangle" },
  ],
  wrong: [
    { freq: 220, start: 0, duration: 0.18, type: "sawtooth", slideTo: 150, volume: 0.14 },
    { freq: 165, start: 0.12, duration: 0.22, type: "sawtooth", slideTo: 110, volume: 0.14 },
  ],
  win: [
    ...rise([523, 659, 784], 0.13, "square", 0.1),
    { freq: 1046, start: 0.42, duration: 0.5, type: "square" },
    { freq: 784, start: 0.42, duration: 0.5, type: "triangle" },
  ],
  lose: rise([392, 349, 311, 262], 0.2, "triangle", 0.5),
  dice: Array.from({ length: 6 }, (_, i) => ({
    freq: 1500 + (i % 3) * 400,
    start: i * 0.06,
    duration: 0.04,
    noise: true,
    volume: 0.16,
  })),
  levelUp: rise([523, 659, 784, 1046, 1318], 0.08, "triangle", 0.35),
  levelDown: [{ freq: 520, start: 0, duration: 0.4, type: "triangle", slideTo: 200 }],
  death: [
    { freq: 330, start: 0, duration: 0.7, type: "sawtooth", slideTo: 60, volume: 0.16 },
    { freq: 120, start: 0.1, duration: 0.6, noise: true, volume: 0.12 },
  ],
  coin: [
    { freq: 1319, start: 0, duration: 0.07, type: "square", volume: 0.1 },
    { freq: 1760, start: 0.07, duration: 0.22, type: "square", volume: 0.1 },
  ],
  turn: [
    { freq: 880, start: 0, duration: 0.12, type: "sine" },
    { freq: 1175, start: 0.12, duration: 0.25, type: "sine" },
  ],
  curse: [
    { freq: 196, start: 0, duration: 0.5, type: "sawtooth", slideTo: 147, volume: 0.12 },
    { freq: 208, start: 0, duration: 0.5, type: "sawtooth", slideTo: 156, volume: 0.12 },
  ],
  door: [
    { freq: 140, start: 0, duration: 0.45, type: "sawtooth", slideTo: 260, volume: 0.1 },
    { freq: 600, start: 0, duration: 0.45, noise: true, volume: 0.08 },
    { freq: 110, start: 0.45, duration: 0.12, type: "square", slideTo: 70, volume: 0.2 },
  ],
  hit: [
    { freq: 1200, start: 0, duration: 0.04, noise: true, volume: 0.25 },
    { freq: 520, start: 0, duration: 0.07, type: "triangle", slideTo: 380, volume: 0.22 },
  ],
  point: rise([523, 784], 0.12, "square", 0.3),
  bounce: [{ freq: 900, start: 0, duration: 0.04, type: "sine", slideTo: 600, volume: 0.14 }],
  serve: [{ freq: 440, start: 0, duration: 0.1, type: "triangle", slideTo: 660 }],
  roll: [{ freq: 160, start: 0, duration: 0.9, noise: true, volume: 0.12 }],
  pins: [
    { freq: 1800, start: 0, duration: 0.5, noise: true, volume: 0.3 },
    { freq: 3000, start: 0.08, duration: 0.3, noise: true, volume: 0.2 },
    { freq: 260, start: 0, duration: 0.15, type: "square", slideTo: 90, volume: 0.15 },
  ],
  strike: [
    { freq: 1800, start: 0, duration: 0.6, noise: true, volume: 0.3 },
    ...rise([523, 659, 784, 1046], 0.09, "square", 0.4).map((n) => ({
      ...n,
      start: n.start + 0.25,
      volume: 0.12,
    })),
  ],
  /* Soft impacts of the Duelo Elemental attacks (games/elemental-cards/attacks.ts). */
  splash: [
    { freq: 1100, start: 0, duration: 0.45, noise: true, volume: 0.2 },
    { freq: 520, start: 0, duration: 0.22, type: "sine", slideTo: 220, volume: 0.14 },
  ],
  sizzle: [
    { freq: 4200, start: 0, duration: 0.7, noise: true, volume: 0.1 },
    { freq: 6500, start: 0.15, duration: 0.6, noise: true, volume: 0.07 },
  ],
  frost: [
    { freq: 1568, start: 0, duration: 0.25, type: "sine", volume: 0.09 },
    { freq: 2093, start: 0.09, duration: 0.3, type: "sine", volume: 0.08 },
    { freq: 2637, start: 0.18, duration: 0.45, type: "sine", volume: 0.07 },
  ],
  flare: [
    { freq: 380, start: 0, duration: 0.55, noise: true, volume: 0.16 },
    { freq: 180, start: 0, duration: 0.4, type: "triangle", slideTo: 320, volume: 0.12 },
  ],
  bubbles: [0, 0.11, 0.2, 0.33].map((start, i) => ({
    freq: 380 + i * 90,
    start,
    duration: 0.07,
    type: "sine" as const,
    slideTo: 760 + i * 120,
    volume: 0.12,
  })),
  crack: [
    { freq: 2600, start: 0, duration: 0.05, noise: true, volume: 0.24 },
    { freq: 1800, start: 0.08, duration: 0.06, noise: true, volume: 0.2 },
    { freq: 320, start: 0, duration: 0.2, type: "triangle", slideTo: 130, volume: 0.14 },
  ],
  /** Power building up before a special attack. */
  charge: [
    { freq: 140, start: 0, duration: 1.1, type: "sawtooth", slideTo: 620, volume: 0.06 },
    { freq: 280, start: 0.1, duration: 1, type: "sine", slideTo: 1240, volume: 0.07 },
    { freq: 900, start: 0.3, duration: 0.8, noise: true, volume: 0.05 },
  ],
  eruption: [
    { freq: 160, start: 0, duration: 0.9, noise: true, volume: 0.3 },
    { freq: 110, start: 0, duration: 0.7, type: "triangle", slideTo: 38, volume: 0.22 },
    { freq: 700, start: 0.05, duration: 0.6, noise: true, volume: 0.12 },
  ],
  tsunami: [
    { freq: 300, start: 0, duration: 0.95, noise: true, volume: 0.26 },
    { freq: 900, start: 0.1, duration: 0.8, noise: true, volume: 0.14 },
    { freq: 90, start: 0, duration: 0.8, type: "sine", slideTo: 45, volume: 0.18 },
  ],
  blizzard: [
    { freq: 3200, start: 0, duration: 0.9, noise: true, volume: 0.14 },
    { freq: 2600, start: 0.05, duration: 0.06, noise: true, volume: 0.22 },
    { freq: 1568, start: 0.15, duration: 0.35, type: "sine", volume: 0.08 },
    { freq: 2349, start: 0.25, duration: 0.4, type: "sine", volume: 0.07 },
    { freq: 3136, start: 0.35, duration: 0.5, type: "sine", volume: 0.06 },
  ],
  // Bingo: bolinhas batendo dentro do globo (cerca de 1,5 s) e o "plim" da bolinha revelada.
  globe: Array.from({ length: 14 }, (_, i) => ({
    freq: 2200 + ((i * 523) % 1400),
    start: i * 0.1,
    duration: 0.05,
    noise: true,
    volume: 0.1,
  })),
  plim: [
    { freq: 1568, start: 0, duration: 0.5, type: "sine", volume: 0.16 },
    { freq: 2093, start: 0.08, duration: 0.7, type: "sine", volume: 0.12 },
  ],
  // Bingo: alguém ficou "por uma!" (notas graves que sobem devagar) e novo prêmio (fanfarra curta).
  suspense: [
    { freq: 196, start: 0, duration: 0.35, type: "triangle", volume: 0.14 },
    { freq: 233, start: 0.3, duration: 0.35, type: "triangle", volume: 0.14 },
    { freq: 277, start: 0.6, duration: 0.35, type: "triangle", volume: 0.15 },
    { freq: 330, start: 0.9, duration: 0.7, type: "triangle", volume: 0.16, slideTo: 349 },
  ],
  prize: [
    { freq: 523, start: 0, duration: 0.15, type: "square", volume: 0.1 },
    { freq: 659, start: 0.15, duration: 0.15, type: "square", volume: 0.1 },
    { freq: 784, start: 0.3, duration: 0.15, type: "square", volume: 0.1 },
    { freq: 1047, start: 0.45, duration: 0.6, type: "square", volume: 0.12 },
  ],
};

const MUTE_KEY = "pg:host:muted";

let context: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let muted = false;
const muteListeners = new Set<() => void>();

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  context ??= new Ctor();
  return context;
}

function getNoise(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer) return noiseBuffer;
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // A fixed pseudo-random sequence is enough for a noise burst (and needs no Math.random).
  let seed = 1234567;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed / 2147483648 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

/** Call from a user gesture so the browser allows audio later. */
export function unlockAudio(): void {
  void getContext()
    ?.resume()
    .catch(() => undefined);
}

function playNote(ctx: AudioContext, note: Note, now: number): void {
  const at = now + note.start;
  const end = at + note.duration;
  const gain = ctx.createGain();
  const peak = note.volume ?? 0.18;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  if (note.noise) {
    const source = ctx.createBufferSource();
    source.buffer = getNoise(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = note.freq;
    filter.Q.value = 0.8;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(at);
    source.stop(end + 0.05);
    return;
  }

  const osc = ctx.createOscillator();
  osc.type = note.type ?? "sine";
  osc.frequency.setValueAtTime(note.freq, at);
  if (note.slideTo) osc.frequency.exponentialRampToValueAtTime(note.slideTo, end);
  osc.connect(gain).connect(ctx.destination);
  osc.start(at);
  osc.stop(end + 0.05);
}

/** A sound that cannot start within this time is dropped: late is worse than none. */
const MAX_LATE_MS = 500;

/**
 * Runs `play` once the context is running. Before the first tap on the page the browser keeps it
 * suspended; without the time limit, every sound asked for until then would play at once on that tap.
 */
function whenRunning(ctx: AudioContext, askedAt: number, play: () => void): void {
  if (ctx.state === "running") {
    play();
    return;
  }
  ctx
    .resume()
    .then(() => {
      if (!muted && performance.now() - askedAt <= MAX_LATE_MS) play();
    })
    .catch(() => undefined);
}

export function playCue(cue: SoundCue): void {
  if (muted) return;
  const ctx = getContext();
  if (!ctx || ctx.state === "closed") return;
  whenRunning(ctx, performance.now(), () => {
    const now = ctx.currentTime;
    for (const note of cues[cue]) playNote(ctx, note, now);
  });
}

/** A recorded sound (audio file served by the web app). Times in seconds. */
export interface SoundClip {
  src: string;
  /** Gain: 1 = as recorded; above 1 amplifies quiet files. */
  volume?: number;
  /** Skips this much of the file (leading silence). */
  offset?: number;
  /** Waits before playing. */
  delay?: number;
  /** A new clip stops the one still playing (or waiting) on the same channel. */
  channel?: string;
}

const clipBuffers = new Map<string, Promise<AudioBuffer | null>>();
const activeClips = new Map<AudioBufferSourceNode, string | undefined>();

function loadClip(ctx: AudioContext, src: string): Promise<AudioBuffer | null> {
  const cached = clipBuffers.get(src);
  if (cached) return cached;
  const loading = fetch(src)
    .then((response) => {
      if (!response.ok) throw new Error(`${src}: ${response.status}`);
      return response.arrayBuffer();
    })
    .then((data) => ctx.decodeAudioData(data))
    .catch(() => {
      // Forgotten so the next play tries again.
      clipBuffers.delete(src);
      return null;
    });
  clipBuffers.set(src, loading);
  return loading;
}

function stopClips(channel?: string): void {
  for (const [source, sourceChannel] of activeClips) {
    if (channel !== undefined && sourceChannel !== channel) continue;
    source.stop();
    activeClips.delete(source);
  }
}

/** Downloads and decodes the clips ahead of time, so the first play is not late. */
export function usePreloadClips(urls: readonly string[]): void {
  useEffect(() => {
    const ctx = getContext();
    if (!ctx) return;
    for (const src of urls) void loadClip(ctx, src);
  }, [urls]);
}

export function playClip(clip: SoundClip): void {
  if (muted) return;
  const ctx = getContext();
  if (!ctx || ctx.state === "closed") return;
  const askedAt = performance.now();
  whenRunning(ctx, askedAt, () => {
    void loadClip(ctx, clip.src).then((buffer) => {
      const late = performance.now() - askedAt;
      if (!buffer || muted || late > MAX_LATE_MS) return;
      if (clip.channel !== undefined) stopClips(clip.channel);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.value = clip.volume ?? 1;
      source.connect(gain).connect(ctx.destination);
      source.onended = () => activeClips.delete(source);
      activeClips.set(source, clip.channel);
      const wait = Math.max(0, (clip.delay ?? 0) - late / 1000);
      source.start(ctx.currentTime + wait, clip.offset ?? 0);
    });
  });
}

/**
 * Plays a cue for every new game event. `pick` maps an event to a cue or a clip (or null for silence).
 * Events are deduplicated by `key`, so re-renders never replay a sound.
 */
export function useEventSound(
  lastEvent: { key: number; event: unknown } | null,
  pick: (event: unknown) => SoundCue | SoundCue[] | SoundClip | null,
): void {
  const seen = useRef<number | null>(null);
  const pickRef = useRef(pick);
  pickRef.current = pick;
  useEffect(() => {
    if (!lastEvent || seen.current === lastEvent.key) return;
    seen.current = lastEvent.key;
    const result = pickRef.current(lastEvent.event);
    if (result === null) return;
    if (typeof result === "object" && !Array.isArray(result)) {
      playClip(result);
      return;
    }
    for (const cue of Array.isArray(result) ? result : [result]) playCue(cue);
  }, [lastEvent]);
}

/** Mute state persisted in localStorage. */
export function useMuted(): { muted: boolean; toggle: () => void } {
  const [value, setValue] = useState(false);

  useEffect(() => {
    const sync = () => setValue(muted);
    try {
      muted = localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      /* ignore */
    }
    muteListeners.add(sync);
    sync();
    return () => {
      muteListeners.delete(sync);
    };
  }, []);

  const toggle = useCallback(() => {
    muted = !muted;
    if (muted) stopClips();
    try {
      localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    } catch {
      /* ignore */
    }
    muteListeners.forEach((listener) => listener());
  }, []);

  return { muted: value, toggle };
}
