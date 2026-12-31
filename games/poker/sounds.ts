import type { SoundClip } from "@party-games/ui";
import type { GameEvent } from "./types";

/*
 * Sounds of the TV and of the tutorial (`apps/web/public/poker/sons/`), generated on ElevenLabs.
 * `volume` evens out the files and `offset` skips the silence at the start (both measured on the
 * MP3s: changed a file, check the two).
 */

const url = (name: string) => `/poker/sons/${name}.mp3`;

export const SOUNDS = {
  shuffle: { src: url("embaralha"), volume: 1.3, offset: 0.12 },
  deal: { src: url("carta"), volume: 1.2, offset: 0.2 },
  flip: { src: url("vira"), volume: 0.9, offset: 0.29 },
  check: { src: url("passa"), volume: 0.55 },
  chips: { src: url("fichas"), volume: 0.9, offset: 0.11 },
  fold: { src: url("desiste"), volume: 1.1, offset: 0.12 },
  allIn: { src: url("all-in"), volume: 0.36, offset: 0.16 },
  collect: { src: url("recolhe"), volume: 1.2, offset: 0.1 },
  turn: { src: url("vez"), volume: 0.8 },
  suspense: { src: url("suspense"), volume: 0.3 },
  win: { src: url("vence"), volume: 0.26 },
  level: { src: url("nivel"), volume: 0.38 },
  champion: { src: url("campeao"), volume: 0.34 },
} as const satisfies Record<string, SoundClip>;

export const SOUND_URLS: readonly string[] = Object.values(SOUNDS).map((clip) => clip.src);

const at = (clip: SoundClip, delay: number): SoundClip => ({ ...clip, delay });

/* Seconds. */
const SHUFFLE = 1.1;
const FLIP_STEP = 0.16;
/** The chips of the street reach the pot before the next cards turn over. */
const COLLECT = 0.45;

const bigMoment = (event: GameEvent): boolean => event.type === "game_over";

/**
 * Sounds of the events that arrived together, in order: a last call, the bets going to the pot,
 * the new card and the winner may all come in the same view, and must not sound at once.
 */
export function soundsFor(events: readonly GameEvent[]): SoundClip[] {
  const clips: SoundClip[] = [];
  let clock = 0;
  const play = (clip: SoundClip, length: number) => {
    clips.push(at(clip, clock));
    clock += length;
  };
  const over = events.some(bigMoment);
  for (const event of events) {
    switch (event.type) {
      case "hand_start":
        play(SOUNDS.shuffle, SHUFFLE);
        play(SOUNDS.deal, 0.15);
        play(SOUNDS.deal, 0.2);
        break;
      case "level_up":
        play(SOUNDS.level, 0.8);
        break;
      case "action":
        if (event.action === "small_blind" || event.action === "big_blind" || event.action === "post") break;
        if (event.action === "fold") play(SOUNDS.fold, 0.3);
        else if (event.action === "check") play(SOUNDS.check, 0.35);
        else if (event.action === "all_in") play(SOUNDS.allIn, 0.9);
        else play(SOUNDS.chips, 0.35);
        break;
      case "street":
        play(SOUNDS.collect, COLLECT);
        event.cards.forEach(() => play(SOUNDS.flip, FLIP_STEP));
        break;
      case "runout":
        play(SOUNDS.suspense, 0);
        break;
      case "shown":
      case "rebuy":
        play(event.type === "shown" ? SOUNDS.flip : SOUNDS.chips, 0.2);
        break;
      case "won":
        // One sound for all the pots, and none under the champion's fanfare.
        if (!over && !clips.some((c) => c.src === SOUNDS.win.src)) play(SOUNDS.win, 0.3);
        break;
      case "game_over":
        play(SOUNDS.champion, 0);
        break;
      default:
        break;
    }
  }
  return clips;
}
