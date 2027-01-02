import type { LoopClip, SoundClip } from "@party-games/ui";
import type { ViewKind } from "./config";
import type { GameEvent, Outcome } from "./types";

/*
 * Sounds of the TV and of the tutorial (`apps/web/public/andarilhos/sons/`), generated on ElevenLabs.
 * `volume` evens out the files, which came with very different levels, and `offset` skips the silence
 * at the start (both measured on the MP3s: changed a file, check the two).
 */

const url = (name: string) => `/andarilhos/sons/${name}.mp3`;

export const SOUNDS = {
  start: { src: url("inicio"), volume: 0.42 },
  turn: { src: url("vez"), volume: 0.6 },
  /** One per space walked. Recorded very low. */
  step: { src: url("passo"), volume: 4.5, offset: 0.02 },
  inn: { src: url("hospedaria"), volume: 2, offset: 0.18 },
  market: { src: url("mercado"), volume: 0.95, offset: 0.2 },
  /** Left without buying, eating or painting. */
  nothing: { src: url("seguir"), volume: 0.17, offset: 0.14 },
  rice: { src: url("arrozal"), volume: 0.32, offset: 0.24 },
  temple: { src: url("santuario"), volume: 1.3, offset: 0.07 },
  spring: { src: url("fonte"), volume: 0.58 },
  encounter: { src: url("encontro"), volume: 0.4 },
  meal: { src: url("refeicao"), volume: 0.62 },
  bamboo: { src: url("bambuzal"), volume: 0.48 },
  mountain: { src: url("montanha"), volume: 0.6 },
  sea: { src: url("mar"), volume: 0.37 },
  painted: { src: url("pintura-completa"), volume: 0.38 },
  ability: { src: url("habilidade"), volume: 0.5 },
  /** The roll is shorter than the suspense: it waits, to end close to the result. */
  suspense: { src: url("premio-suspense"), volume: 0.33, delay: 0.6 },
  award: { src: url("premio"), volume: 0.37 },
  nobody: { src: url("premio-ninguem"), volume: 0.6 },
  win: { src: url("vitoria"), volume: 0.3 },
} as const satisfies Record<string, SoundClip>;

/** The countryside, under everything else. Recorded very low. */
export const AMBIENCE: LoopClip = { src: url("ambiente"), volume: 5, loopStart: 0, loopEnd: 20 };

export const SOUND_URLS: readonly string[] = [...Object.values(SOUNDS), AMBIENCE].map((clip) => clip.src);

/** Sound of an event. Turns, steps and stops follow the screen (`use-game-sounds.ts`). */
export function eventSound(event: GameEvent): SoundClip | null {
  switch (event.type) {
    case "journey_start":
      return SOUNDS.start;
    case "award":
      if (event.stage === "suspense") return SOUNDS.suspense;
      return event.someone ? SOUNDS.award : SOUNDS.nobody;
    case "final":
      return SOUNDS.win;
    default:
      return null;
  }
}

const after = (clip: SoundClip, delay: number): SoundClip => ({ ...clip, delay });
const paintingSound = (view: ViewKind, first: boolean): SoundClip => (first ? SOUNDS.painted : SOUNDS[view]);

function stopSound(outcome: Outcome): SoundClip {
  switch (outcome.kind) {
    case "market":
      return outcome.itemIds.length > 0 ? SOUNDS.market : SOUNDS.nothing;
    case "inn":
      return outcome.dishId ? SOUNDS.meal : SOUNDS.nothing;
    case "rice":
    case "temple":
    case "spring":
    case "encounter":
      return SOUNDS[outcome.kind];
    default:
      return outcome.part ? paintingSound(outcome.part.view, outcome.firstToFinish) : SOUNDS.nothing;
  }
}

/** What happened at a stop: its sound, then the painting an encounter gave, then the ability. */
export function outcomeSounds(outcome: Outcome): SoundClip[] {
  const clips = [stopSound(outcome)];
  if (outcome.kind === "encounter" && outcome.part) clips.push(after(paintingSound(outcome.part.view, outcome.firstToFinish), 0.8));
  if (outcome.ability) clips.push(after(SOUNDS.ability, clips.length * 0.8));
  return clips;
}
