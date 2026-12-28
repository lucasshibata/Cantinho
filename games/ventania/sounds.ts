import type { SoundClip } from "@party-games/ui";
import { GUARDIAN_ROLL } from "./constants";
import type { GameEvent, HostView } from "./types";

/*
 * Sounds of the TV (`apps/web/public/ventania/sons/`), generated on ElevenLabs. `volume` evens out
 * the files, which came with very different levels, and `offset` skips the silence at the start
 * (both measured on the MP3s: changed a file, check the two).
 */

const url = (name: string) => `/ventania/sons/${name}.mp3`;

export const SOUNDS = {
  start: { src: url("comeco"), volume: 0.27 },
  turn: { src: url("vez"), volume: 1 },
  dice: { src: url("dados"), volume: 1.6, offset: 0.34 },
  harvest: { src: url("colheita"), volume: 0.9 },
  bridge: { src: url("ponte"), volume: 5 },
  outpost: { src: url("posto"), volume: 1.4, offset: 0.36 },
  upgrade: { src: url("melhoria"), volume: 0.27 },
  order: { src: url("encomenda"), volume: 1.1, offset: 0.39 },
  inventionBought: { src: url("invento-compra"), volume: 2.4 },
  inventionPlayed: { src: url("invento-uso"), volume: 0.6 },
  trade: { src: url("troca"), volume: 9, offset: 0.08 },
  guardianWakes: { src: url("guardiao-acorda"), volume: 0.38 },
  tribute: { src: url("tributo"), volume: 1.7, offset: 0.14 },
  guardianFlies: { src: url("guardiao-voa"), volume: 0.25 },
  steal: { src: url("roubo"), volume: 0.6 },
  win: { src: url("vitoria"), volume: 0.28 },
} as const satisfies Record<string, SoundClip>;

export const SOUND_URLS: readonly string[] = Object.values(SOUNDS).map((clip) => clip.src);

/** Seconds between the outpost and its bridge, in the placement. */
const BRIDGE_AFTER = 0.3;
/** Seconds until the Guardian lands and robs. */
const STEAL_AFTER = 0.75;

export interface SoundPlan {
  clips: SoundClip[];
  /** Seconds, from now, until the consequences of this event may sound. */
  hold: number;
}

const SILENCE: SoundPlan = { clips: [], hold: 0 };
const at = (clip: SoundClip, delay: number): SoundClip => (delay > 0 ? { ...clip, delay } : clip);

/**
 * Sounds of an event. The server sends an action and what comes from it together (the last base of
 * the placement and the first turn, the winning order and the end): the new phase waits for
 * `wait`, what is left of the previous `hold`.
 */
export function soundsFor(event: GameEvent, wait: number): SoundPlan {
  switch (event.type) {
    case "placed":
      return { clips: [SOUNDS.outpost, at(SOUNDS.bridge, BRIDGE_AFTER)], hold: 0.9 };
    case "rolled":
      // What the roll brings waits for the dice to land (`landedSound`).
      return { clips: [SOUNDS.dice], hold: 0 };
    case "trade":
      return { clips: [SOUNDS.trade], hold: 0.9 };
    case "invention_played":
      return { clips: [SOUNDS.inventionPlayed], hold: 0.7 };
    case "guardian_moved":
      return {
        clips: event.stole
          ? [SOUNDS.guardianFlies, at(SOUNDS.steal, STEAL_AFTER)]
          : [SOUNDS.guardianFlies],
        hold: 0,
      };
    case "built":
      switch (event.kind) {
        case "bridge":
          return { clips: [SOUNDS.bridge], hold: 0.5 };
        case "outpost":
          return { clips: [SOUNDS.outpost], hold: 0.4 };
        case "village":
        case "citadel":
          return { clips: [SOUNDS.upgrade], hold: 0.9 };
        case "order":
          return { clips: [SOUNDS.order], hold: 0.8 };
        case "invention":
          return { clips: [SOUNDS.inventionBought], hold: 0.4 };
      }
      break;
    case "phase":
      switch (event.phase) {
        case "placement":
          return { clips: [SOUNDS.start], hold: 0 };
        case "roll":
          return { clips: [at(SOUNDS.turn, wait)], hold: wait };
        case "tribute":
          return { clips: [at(SOUNDS.tribute, wait)], hold: wait };
        case "final":
          return { clips: [at(SOUNDS.win, wait)], hold: wait };
        // The dice and the Guardian have their own events; trading comes right after the harvest.
        case "intro":
        case "dice":
        case "guardian":
        case "turn":
          return { clips: [], hold: wait };
      }
  }
  return SILENCE;
}

/** When the dice land: the dragon on a 7, the harvest if any isle produced. */
export function landedSound(view: Pick<HostView, "dice" | "production">): SoundClip | null {
  if (!view.dice) return null;
  if (view.dice[0] + view.dice[1] === GUARDIAN_ROLL) return SOUNDS.guardianWakes;
  return view.production.length > 0 ? SOUNDS.harvest : null;
}
