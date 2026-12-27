import { DICE_THROW_MS } from "@party-games/dice";
import type { SoundClip } from "@party-games/ui";
import { getCardDef } from "./cards";
import type { GameEvent, Resolution } from "./types";

/*
 * Sons do jogo, na TV e nos celulares (`apps/web/public/rei-das-lendas/sons/`), gerados na ElevenLabs.
 * `volume` iguala os arquivos, que saíram com volumes muito diferentes, e `offset` pula o silêncio
 * do começo (ambos medidos nos MP3: trocou o arquivo, confira os dois).
 */

const url = (name: string) => `/rei-das-lendas/sons/${name}.mp3`;

export const SOUNDS = {
  phoenix: { src: url("fenix"), volume: 0.6, offset: 0.2 },
  hydra: { src: url("hidra"), volume: 0.55, offset: 0.04 },
  minotaur: { src: url("minotauro"), volume: 0.4, offset: 0.22 },
  hippogriff: { src: url("hipogrifo"), volume: 0.65 },
  cerberus: { src: url("cerbero"), volume: 0.25 },
  chimera: { src: url("quimera"), volume: 0.2 },
  pickOpen: { src: url("escolha"), volume: 1.2 },
  turn: { src: url("vez"), volume: 0.7 },
  dice: { src: url("dados"), volume: 2.5, offset: 0.06 },
  hit: { src: url("pancada"), volume: 0.8 },
  shield: { src: url("escudo"), volume: 0.5 },
  /** Um canal só: vários nocautes na mesma jogada soam uma vez. */
  knockOut: { src: url("derrotada"), volume: 0.45, channel: "rdl-knockout" },
  fame: { src: url("fama"), volume: 1.2 },
  heal: { src: url("cura"), volume: 4 },
  energy: { src: url("energia"), volume: 0.8 },
  enter: { src: url("olimpo"), volume: 0.6 },
  decide: { src: url("fugir-ou-ficar"), volume: 0.45 },
  fled: { src: url("fugiu"), volume: 1.8 },
  stayed: { src: url("ficou"), volume: 1.1 },
  buy: { src: url("compra"), volume: 0.7 },
  sweep: { src: url("troca-vitrine"), volume: 2.5, offset: 0.08 },
  win: { src: url("vitoria"), volume: 0.38 },
} as const satisfies Record<string, SoundClip>;

export const SOUND_URLS: readonly string[] = Object.values(SOUNDS).map((clip) => clip.src);

/** O grito de cada criatura, na ordem de `MONSTER_NAMES`. */
export const CREATURE_SOUNDS: readonly SoundClip[] = [
  SOUNDS.phoenix,
  SOUNDS.hydra,
  SOUNDS.minotaur,
  SOUNDS.hippogriff,
  SOUNDS.cerberus,
  SOUNDS.chimera,
];

/** Segundos até os dados pararem na TV (o lançamento em 3D). */
const DICE_STOP_AT = DICE_THROW_MS / 1000;
/** Segundos até a miniatura pisar no pedestal (poeira `rdl-land`, em `host-effects.tsx`). */
const LANDS_AT = 0.75;
/** O nocaute vem logo depois da pancada que o causou. */
const KNOCK_OUT_AFTER = 0.35;
/** Entre um ganho e outro da mesma rolagem. */
const STEP = 0.4;

export interface SoundPlan {
  clips: SoundClip[];
  /** Segundos, a partir de agora, até as consequências deste evento poderem soar. */
  hold: number;
}

const at = (clip: SoundClip, delay: number): SoundClip => (delay > 0 ? { ...clip, delay } : clip);

/** Um som depois do outro, a partir de `wait`. */
function inTurn(clips: readonly SoundClip[], wait: number): SoundPlan {
  return {
    clips: clips.map((clip, i) => at(clip, wait + i * STEP)),
    hold: wait + clips.length * STEP,
  };
}

function resolutionClips(r: Resolution): SoundClip[] {
  const clips: SoundClip[] = [];
  if (r.hits.some((h) => !h.blocked)) clips.push(SOUNDS.hit);
  else if (r.hits.length > 0) clips.push(SOUNDS.shield);
  if (r.fame > 0) clips.push(SOUNDS.fame);
  if (r.healed > 0) clips.push(SOUNDS.heal);
  if (r.energy > 0) clips.push(SOUNDS.energy);
  return clips;
}

/** O que a carta faz na hora. "Invasão do Olimpo" não entra aqui: ela traz o próprio `entered`. */
function cardClips(cardId: string): SoundClip[] {
  switch (getCardDef(cardId).effect.kind) {
    case "fame":
    case "fame_swing":
      return [SOUNDS.fame];
    case "heal":
    case "max_hp":
      return [SOUNDS.heal];
    case "damage_others":
      return [SOUNDS.hit];
    case "fame_self_damage":
      return [SOUNDS.hit, SOUNDS.fame];
    default:
      return [];
  }
}

/**
 * Sons de um evento na TV. O servidor manda a jogada e as consequências dela juntas (rolou, bateu,
 * derrubou, entrou no Olimpo): estas esperam `wait`, o que falta do `hold` anterior, para tocar em
 * sequência e não entregar o resultado antes de os dados pararem.
 */
export function soundsFor(event: GameEvent, wait: number): SoundPlan {
  switch (event.type) {
    case "pick_open":
      return { clips: [SOUNDS.pickOpen], hold: 0 };
    case "picked": {
      const cry = CREATURE_SOUNDS[event.monsterIndex];
      return { clips: cry ? [cry] : [], hold: 0 };
    }
    case "turn_start":
      // Começar a vez no Olimpo dá Fama.
      return inTurn(event.centerFame > 0 ? [SOUNDS.turn, SOUNDS.fame] : [SOUNDS.turn], wait);
    case "rolled":
      return { clips: [SOUNDS.dice], hold: DICE_STOP_AT };
    case "resolved":
      return inTurn(resolutionClips(event.resolution), wait);
    case "eliminated":
      // Chega antes do `resolved` da pancada que o causou: não segura a fila.
      return { clips: [at(SOUNDS.knockOut, wait + KNOCK_OUT_AFTER)], hold: wait };
    case "entered": {
      const lands = Math.max(wait, LANDS_AT);
      return { clips: [at(SOUNDS.enter, lands)], hold: lands + 0.5 };
    }
    case "yield_asked":
      return { clips: [at(SOUNDS.decide, wait)], hold: wait };
    case "yield_answered":
      return inTurn([event.leave ? SOUNDS.fled : SOUNDS.stayed], wait);
    case "bought":
      return inTurn([SOUNDS.buy, ...cardClips(event.cardId)], 0);
    case "swept":
      return { clips: [SOUNDS.sweep], hold: 0 };
    case "game_over":
      // Sem vencedor (só sobraram bots): nada a comemorar.
      return { clips: event.winnerIds.length > 0 ? [at(SOUNDS.win, wait)] : [], hold: wait };
    case "rejected":
      return { clips: [], hold: wait };
  }
}

/** O evento é algo que `me` fez ou que aconteceu com ele? */
function concerns(event: GameEvent, me: string): boolean {
  switch (event.type) {
    case "pick_open":
      return false;
    case "resolved":
      return event.resolution.playerId === me;
    case "yield_asked":
      return event.playerIds.includes(me);
    case "game_over":
      return event.winnerIds.includes(me);
    default:
      return event.playerId === me;
  }
}

/**
 * Sons no celular de `me`: só o que ele fez ou sofreu (o resto já soa na TV), no mesmo instante da
 * TV. O `hold` dos outros também conta, para as consequências caírem juntas.
 */
export function phoneSoundsFor(event: GameEvent, me: string, wait: number): SoundPlan {
  const plan = soundsFor(event, wait);
  if (concerns(event, me)) return plan;
  if (event.type === "resolved") {
    const hit = event.resolution.hits.find((h) => h.targetId === me);
    if (hit) return { ...plan, clips: [at(hit.blocked ? SOUNDS.shield : SOUNDS.hit, wait)] };
  }
  return { ...plan, clips: [] };
}
