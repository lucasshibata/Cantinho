import type { SoundClip } from "@party-games/ui";
import type { GameEvent } from "./types";

/*
 * Sons da TV (`apps/web/public/tijolinhos/sons/`), gerados pelo usuário na ElevenLabs.
 * `volume` iguala os arquivos, que saíram com volumes muito diferentes, e `offset` pula o silêncio
 * do começo (ambos medidos nos MP3: trocou o arquivo, confira os dois).
 */

const url = (name: string) => `/tijolinhos/sons/${name}.mp3`;

/** Sons do mesmo canal não se sobrepõem: o novo corta o anterior (a vitória corta o fim da rodada). */
const MAIN = "tijolinhos";

export const SOUNDS = {
  moved: { src: url("mover"), volume: 3.5, offset: 0.1 },
  played: { src: url("jogar"), volume: 0.7, offset: 0.24 },
  opened: { src: url("abriu"), volume: 0.3 },
  drew: { src: url("comprar"), volume: 3, offset: 0.18 },
  passed: { src: url("passar"), volume: 0.4, offset: 0.06 },
  penalty: { src: url("tempo-esgotado"), volume: 0.8 },
  turn: { src: url("vez"), volume: 0.35, channel: MAIN },
  hurry: { src: url("pressa"), volume: 1.8, channel: MAIN },
  roundStart: { src: url("comeco-rodada"), volume: 0.9, offset: 0.18, channel: MAIN },
  roundEnd: { src: url("fim-rodada"), volume: 0.6, channel: MAIN },
  gameOver: { src: url("vitoria"), volume: 0.9, channel: MAIN },
} as const satisfies Record<string, SoundClip>;

export const SOUND_URLS: readonly string[] = Object.values(SOUNDS).map((clip) => clip.src);

/** Segundos até o som do evento anterior terminar: a vez e o fim da rodada chegam junto com a jogada. */
function delayAfter(previous: GameEvent | null): number {
  switch (previous?.type) {
    case "played":
      return previous.opened ? 0.95 : 0.3;
    case "drew":
      return 0.5;
    case "passed":
      return 0.25;
    case "penalty":
      return 0.75;
    default:
      return 0;
  }
}

/** Som de um evento, dado o evento anterior (`null`: sem som). */
export function soundFor(event: GameEvent, previous: GameEvent | null): SoundClip | null {
  switch (event.type) {
    case "round_start":
      return SOUNDS.roundStart;
    case "turn":
      // A primeira vez da rodada chega junto com o começo dela, que já tem o próprio som.
      return previous?.type === "round_start" ? null : { ...SOUNDS.turn, delay: delayAfter(previous) };
    case "moved":
      return SOUNDS.moved;
    case "played":
      return event.opened ? SOUNDS.opened : SOUNDS.played;
    case "drew":
      return SOUNDS.drew;
    case "passed":
      return SOUNDS.passed;
    case "penalty":
      return SOUNDS.penalty;
    case "hurry":
      return SOUNDS.hurry;
    case "round_end":
      return { ...SOUNDS.roundEnd, delay: delayAfter(previous) };
    case "game_over":
      return { ...SOUNDS.gameOver, delay: 0.3 };
    case "rejected":
      return null;
  }
}
