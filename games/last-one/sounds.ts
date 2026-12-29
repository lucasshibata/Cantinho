import type { SoundClip } from "@party-games/ui";
import { LAND_MS, LAST_PLAY_MS } from "./host-play";
import type { Card, GameEvent } from "./types";

/*
 * Sounds of the TV and of the tutorial (`apps/web/public/last-one/sons/`), generated on ElevenLabs.
 * `volume` evens out the files, which came with very different levels, and `offset` skips the
 * silence at the start (both measured on the MP3s: changed a file, check the two).
 */

const url = (name: string) => `/last-one/sons/${name}.mp3`;

export const SOUNDS = {
  start: { src: url("comeco"), volume: 1.6, offset: 0.2 },
  card: { src: url("carta"), volume: 0.8, offset: 0.13 },
  skip: { src: url("pula"), volume: 0.9 },
  reverse: { src: url("inverte"), volume: 0.45 },
  draw2: { src: url("mais-dois"), volume: 0.5 },
  wild: { src: url("coringa"), volume: 1.9 },
  wild4: { src: url("coringa-4"), volume: 1.4 },
  /** A swish, and the snap of the card `CUT_SNAP` seconds into the file. */
  cut: { src: url("corte"), volume: 1 },
  /** One card. */
  draw: { src: url("compra"), volume: 2.4, offset: 0.18 },
  block: { src: url("bloqueio"), volume: 0.4, offset: 0.06 },
  swap: { src: url("troca"), volume: 0.28 },
  race: { src: url("corrida"), volume: 1.7 },
  called: { src: url("last"), volume: 0.35 },
  denounced: { src: url("esqueceu"), volume: 0.33 },
  roundEnd: { src: url("fim-rodada"), volume: 0.7 },
  win: { src: url("vitoria"), volume: 0.48 },
} as const satisfies Record<string, SoundClip>;

export const SOUND_URLS: readonly string[] = Object.values(SOUNDS).map((clip) => clip.src);

/* Seconds. */
/** The card flies before it hits the table. */
const LAND = LAND_MS / 1000;
const CUT_SNAP = 0.38;
/** Between the card hitting the table and the sound of what it does. */
const EFFECT_AFTER = 0.1;
/** Between two cards drawn together. */
const DRAW_STEP = 0.14;
/** A long accumulated draw does not need every card. */
const MAX_DRAW_SOUNDS = 6;
/** The result only shows up after the last play has been seen. */
const RESULT = LAST_PLAY_MS / 1000;

export interface SoundPlan {
  clips: SoundClip[];
  /** Seconds, from now, until the consequences of this event may sound. */
  hold: number;
}

const at = (clip: SoundClip, delay: number): SoundClip => ({ ...clip, delay });

/** What an action card or a wild card adds to the slap, and how long it takes. */
const EFFECTS: Record<Exclude<Card["kind"], "number">, { clip: SoundClip; length: number }> = {
  skip: { clip: SOUNDS.skip, length: 0.5 },
  reverse: { clip: SOUNDS.reverse, length: 0.4 },
  draw2: { clip: SOUNDS.draw2, length: 0.4 },
  wild: { clip: SOUNDS.wild, length: 0.6 },
  wild4: { clip: SOUNDS.wild4, length: 0.6 },
};

function playedSounds(card: Card, cut: boolean): SoundPlan {
  const clips = [cut ? at(SOUNDS.cut, LAND - CUT_SNAP) : at(SOUNDS.card, LAND)];
  if (card.kind === "number") return { clips, hold: LAND + 0.2 };
  const { clip, length } = EFFECTS[card.kind];
  const start = LAND + EFFECT_AFTER;
  return { clips: [...clips, at(clip, start)], hold: start + length };
}

function drawSounds(count: number, start: number): SoundPlan {
  const cards = Math.min(count, MAX_DRAW_SOUNDS);
  const clips = Array.from({ length: cards }, (_, i) => at(SOUNDS.draw, start + i * DRAW_STEP));
  return { clips, hold: start + cards * DRAW_STEP };
}

/**
 * Sounds of an event. The server sends a play and what comes from it together (the draw of a +2,
 * the race, the end of the round): the consequences wait for `wait`, what is left of the previous
 * `hold`.
 */
export function soundsFor(event: GameEvent, wait: number): SoundPlan {
  switch (event.type) {
    case "round_start":
      return { clips: [SOUNDS.start], hold: 0 };
    case "played":
      return playedSounds(event.card, event.cut);
    case "blocked":
      return { clips: [at(SOUNDS.block, wait)], hold: wait + 0.5 };
    case "swapped":
      return { clips: [at(SOUNDS.swap, wait)], hold: wait + 1.7 };
    case "race":
      return { clips: [at(SOUNDS.race, wait)], hold: wait };
    case "drew":
      // Drawing by choice answers a tap: right away.
      return drawSounds(event.count, event.reason === "choice" ? 0 : wait);
    case "called":
      return { clips: [SOUNDS.called], hold: 0 };
    case "denounced":
      return { clips: [SOUNDS.denounced], hold: 0.7 };
    case "round_end":
      return { clips: [at(SOUNDS.roundEnd, Math.max(wait, RESULT))], hold: wait };
    case "game_over":
      return { clips: [at(SOUNDS.win, Math.max(wait, RESULT))], hold: wait };
    case "skipped":
    case "passed":
    case "removed":
    case "rejected":
      return { clips: [], hold: 0 };
  }
}
