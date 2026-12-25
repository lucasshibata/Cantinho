import type { SoundClip } from "@party-games/ui";
import type { GameEvent, PlayRecord } from "./types";

/*
 * Sons da TV e do tutorial (`apps/web/public/dobradinha/sons/`), gerados pelo usuário na ElevenLabs.
 * `volume` iguala os arquivos, que saíram com volumes muito diferentes, e `offset` pula o silêncio
 * do começo (ambos medidos nos MP3: trocou o arquivo, confira os dois).
 */

const url = (name: string) => `/dobradinha/sons/${name}.mp3`;

/** Sons do mesmo canal não se sobrepõem: o novo corta o anterior (a vitória corta o fim da rodada). */
const MAIN = "dobradinha";

export const SOUNDS = {
  card: { src: url("jogar"), volume: 0.8, offset: 0.2 },
  doubled: { src: url("dobrou"), volume: 0.5 },
  wild: { src: url("curinga"), volume: 1.2, offset: 0.06 },
  skip: { src: url("passa-vez"), volume: 0.8 },
  reverse: { src: url("inverte"), volume: 0.8 },
  pile: { src: url("pilha"), volume: 0.5 },
  drew: { src: url("comprar"), volume: 1.1, offset: 0.25 },
  forgot: { src: url("esqueci"), volume: 0.3 },
  /** O arquivo é quase mudo (pico de 0,011), por isso o ganho alto. */
  turn: { src: url("vez"), volume: 10, channel: MAIN },
  roundStart: { src: url("comeco-rodada"), volume: 0.65, channel: MAIN },
  roundEnd: { src: url("fim-rodada"), volume: 0.9, channel: MAIN },
  gameOver: { src: url("vitoria"), volume: 0.42, channel: MAIN },
  /** Só no tutorial: o dedo toca numa carta ou num botão. */
  select: { src: url("selecionar"), volume: 1.6, offset: 0.08 },
} as const satisfies Record<string, SoundClip>;

export const SOUND_URLS: readonly string[] = Object.values(SOUNDS).map((clip) => clip.src);

export interface SoundPlan {
  clip: SoundClip | null;
  /** Segundos, a partir de agora, até a próxima consequência poder tocar. */
  hold: number;
}

/** Dobrar é o momento mais forte, mesmo com Curinga. */
function playSound(play: PlayRecord): SoundPlan {
  if (play.doubled) return { clip: SOUNDS.doubled, hold: 0.45 };
  if (play.special === "skip") return { clip: SOUNDS.skip, hold: 0.35 };
  if (play.special === "reverse") return { clip: SOUNDS.reverse, hold: 0.5 };
  if (play.wildValue !== null) return { clip: SOUNDS.wild, hold: 0.6 };
  return { clip: SOUNDS.card, hold: 0.15 };
}

/**
 * Som de um evento da TV. O servidor manda a jogada e as consequências (compra, vez, fim da
 * rodada) em rajada: a jogada toca na hora e as consequências esperam `wait` segundos, o que falta
 * para o som anterior terminar.
 */
export function soundFor(event: GameEvent, wait: number): SoundPlan {
  switch (event.type) {
    case "round_start":
      // Segura a primeira vez da rodada, que chega junto e fica muda (ver `turn`).
      return { clip: SOUNDS.roundStart, hold: ROUND_START_HOLD };
    case "played":
      return playSound(event.play);
    case "pile_taken":
      return { clip: SOUNDS.pile, hold: 0.9 };
    case "forgot":
      return { clip: SOUNDS.forgot, hold: 0.4 };
    case "drew":
      return { clip: { ...SOUNDS.drew, delay: wait }, hold: wait + 0.2 };
    case "turn":
      // Cortaria a abertura da rodada, que está no mesmo canal.
      if (wait > MAX_TURN_WAIT) return { clip: null, hold: wait };
      return { clip: { ...SOUNDS.turn, delay: wait }, hold: wait };
    case "round_end":
      return { clip: { ...SOUNDS.roundEnd, delay: wait }, hold: wait };
    case "game_over":
      return { clip: { ...SOUNDS.gameOver, delay: wait }, hold: wait };
    case "rejected":
      return { clip: null, hold: wait };
  }
}

/** Duração audível da abertura da rodada. */
const ROUND_START_HOLD = 1.2;
/** Nenhuma jogada segura a vez por tanto tempo: acima disso é a abertura da rodada. */
const MAX_TURN_WAIT = 1.1;
