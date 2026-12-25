import type { SoundClip } from "@party-games/ui";
import { getCard } from "./cards";
import type { GameEvent } from "./types";

/*
 * Sons do jogo, na TV e nos celulares (`apps/web/public/dungeon-brawl/sons/`), gerados na ElevenLabs.
 * `volume` iguala os arquivos, que saíram com volumes muito diferentes, e `offset` pula o silêncio
 * do começo (ambos medidos nos MP3: trocou o arquivo, confira os dois).
 */

const url = (name: string) => `/dungeon-brawl/sons/${name}.mp3`;

export const SOUNDS = {
  kick: { src: url("chute"), volume: 0.6 },
  monster: { src: url("monstro"), volume: 0.5 },
  curse: { src: url("maldicao"), volume: 1, offset: 0.08 },
  loot: { src: url("fucar"), volume: 2.5, offset: 0.12 },
  card: { src: url("carta"), volume: 0.8, offset: 0.28 },
  equip: { src: url("equipar"), volume: 0.35, offset: 0.06 },
  potion: { src: url("pocao"), volume: 2, offset: 0.12 },
  boost: { src: url("reforco"), volume: 0.5 },
  combatWon: { src: url("venceu"), volume: 1.2, offset: 0.18 },
  dice: { src: url("dado"), volume: 2, offset: 0.12 },
  escaped: { src: url("escapou"), volume: 0.7 },
  caught: { src: url("pego"), volume: 0.55 },
  levelUp: { src: url("nivel-sobe"), volume: 1.3 },
  levelDown: { src: url("nivel-desce"), volume: 1.8 },
  death: { src: url("morte"), volume: 1.2 },
  win: { src: url("vitoria"), volume: 0.45 },
} as const satisfies Record<string, SoundClip>;

export const SOUND_URLS: readonly string[] = Object.values(SOUNDS).map((clip) => clip.src);

/** Segundos até a bota acertar a porta e até a carta aparecer (`KickOverlay`, em `host-overlays.tsx`). */
const KICK_AT = 0.4;
const CARD_AT = 1;
/** Segundos até o dado parar (`DIE_ROLL_MS`, em `anim.tsx`; o teste confere). */
export const DIE_LANDS_AT = 1.1;

export interface SoundPlan {
  clips: SoundClip[];
  /** Segundos, a partir de agora, até as consequências deste evento poderem soar. */
  hold: number;
}

const at = (clip: SoundClip, delay: number): SoundClip => ({ ...clip, delay });

function doorSounds(cardId: string): SoundPlan {
  const kick = at(SOUNDS.kick, KICK_AT);
  switch (getCard(cardId).kind) {
    case "monster":
      return { clips: [kick, at(SOUNDS.monster, CARD_AT)], hold: CARD_AT + 1 };
    case "curse":
      return { clips: [kick, at(SOUNDS.curse, CARD_AT)], hold: CARD_AT + 0.6 };
    default:
      return { clips: [kick, at(SOUNDS.card, CARD_AT)], hold: CARD_AT + 0.2 };
  }
}

function cardSounds(cardId: string): SoundPlan {
  switch (getCard(cardId).kind) {
    case "item":
      return { clips: [SOUNDS.equip], hold: 0.4 };
    case "potion":
      return { clips: [SOUNDS.potion], hold: 0.5 };
    case "curse":
      return { clips: [SOUNDS.curse], hold: 0.6 };
    case "monster":
      return { clips: [SOUNDS.monster], hold: 1 };
    case "modifier":
      return { clips: [SOUNDS.boost], hold: 0.6 };
    default:
      return { clips: [SOUNDS.card], hold: 0.2 };
  }
}

/**
 * Sons de um evento. O servidor manda a jogada e as consequências dela juntas (rolou o dado, caiu de
 * nível, morreu): estas esperam `wait`, o que falta do `hold` anterior, para tocar em sequência e não
 * entregar o resultado antes da animação. `levelBefore` é o nível de quem mudou de nível.
 */
export function soundsFor(event: GameEvent, wait: number, levelBefore: number): SoundPlan {
  switch (event.type) {
    case "door_opened":
      return event.faceUp ? doorSounds(event.cardId) : { clips: [SOUNDS.loot], hold: 0.7 };
    case "card_played":
      return cardSounds(event.cardId);
    case "combat_won":
      return { clips: [SOUNDS.combatWon], hold: 0.9 };
    case "flee_roll":
      return {
        clips: [SOUNDS.dice, at(event.success ? SOUNDS.escaped : SOUNDS.caught, DIE_LANDS_AT)],
        hold: DIE_LANDS_AT + 0.6,
      };
    case "level_changed": {
      const up = event.level >= levelBefore;
      return { clips: [at(up ? SOUNDS.levelUp : SOUNDS.levelDown, wait)], hold: wait + (up ? 0.6 : 0.9) };
    }
    case "death":
      return { clips: [at(SOUNDS.death, wait)], hold: wait + 1.3 };
    case "game_over":
      // Sem vencedor (só sobraram bots): nada a comemorar.
      return { clips: [at(event.winnerId ? SOUNDS.win : SOUNDS.levelDown, wait)], hold: wait };
  }
}

/**
 * Sons no celular de `me`: só o que ele fez ou o que aconteceu com ele (o resto já soa na TV), no
 * mesmo instante da TV. O `hold` dos outros também conta, para as consequências caírem juntas.
 */
export function phoneSoundsFor(event: GameEvent, me: string, wait: number, levelBefore: number): SoundPlan {
  const plan = soundsFor(event, wait, levelBefore);
  if (event.type === "game_over") {
    return event.winnerId === me ? plan : { ...plan, clips: [at(SOUNDS.levelDown, wait)] };
  }
  return event.playerId === me ? plan : { ...plan, clips: [] };
}
