import {
  ACTION_RULES, AID_GAIN, COUP_COST, EXCHANGE_DRAW, ODD_JOB_GAIN, STEAL_MAX, STRIKE_COST, TAX_GAIN,
} from "./constants";
import type { ActionInfo, ActionKind, Character, GameEvent, LossReason } from "./types";

/* Every text shared by the TV, the phones and the tutorial (pt-BR). */

export const CHARACTER_NAME: Readonly<Record<Character, string>> = {
  treasurer: "Tesoureiro",
  shadow: "Sombra",
  smuggler: "Contrabandista",
  spy: "Espiã",
  guardian: "Guardiã",
};

/** With the article: "a carta é do Tesoureiro", "diz ter a Sombra". */
export const CHARACTER_WITH_ARTICLE: Readonly<Record<Character, string>> = {
  treasurer: "o Tesoureiro",
  shadow: "a Sombra",
  smuggler: "o Contrabandista",
  spy: "a Espiã",
  guardian: "a Guardiã",
};

/** Short guide: what each character does in its turn and what it blocks. */
export const CHARACTER_GUIDE: Readonly<Record<Character, { action: string | null; blocks: string | null }>> = {
  treasurer: { action: `Ganha ${TAX_GAIN} moedas`, blocks: "Bloqueia a Ajuda do Porto" },
  shadow: { action: `Paga ${STRIKE_COST}: o alvo perde 1 influência`, blocks: null },
  smuggler: { action: `Rouba até ${STEAL_MAX} moedas`, blocks: "Bloqueia roubo" },
  spy: { action: `Compra ${EXCHANGE_DRAW} cartas e devolve ${EXCHANGE_DRAW}`, blocks: "Bloqueia roubo" },
  guardian: { action: null, blocks: "Bloqueia a Sombra" },
};

export const ACTION_TEXT: Readonly<Record<ActionKind, { name: string; effect: string }>> = {
  odd_job: { name: "Bico", effect: `Ganhe ${ODD_JOB_GAIN} moeda` },
  aid: { name: "Ajuda do Porto", effect: `Ganhe ${AID_GAIN} moedas` },
  coup: { name: "Golpe", effect: `Pague ${COUP_COST}: o alvo perde 1 influência` },
  tax: { name: "Tesoureiro", effect: `Ganhe ${TAX_GAIN} moedas` },
  strike: { name: "Sombra", effect: `Pague ${STRIKE_COST}: o alvo perde 1 influência` },
  steal: { name: "Contrabandista", effect: `Roube até ${STEAL_MAX} moedas` },
  swap: { name: "Espiã", effect: `Veja ${EXCHANGE_DRAW} cartas e troque` },
};

export type NameOf = (playerId: string) => string;

const coinsText = (n: number) => `${n} ${n === 1 ? "moeda" : "moedas"}`;

/** The declaration as a sentence: "Ana diz ser a Sombra e ataca Beto". */
export function declarationText(action: Pick<ActionInfo, "actorId" | "kind" | "targetId">, nameOf: NameOf): string {
  const who = nameOf(action.actorId);
  const target = action.targetId ? nameOf(action.targetId) : "";
  switch (action.kind) {
    case "odd_job":
      return `${who} faz um Bico`;
    case "aid":
      return `${who} pede a Ajuda do Porto`;
    case "coup":
      return `${who} dá um Golpe em ${target}`;
    case "tax":
      return `${who} diz ter o Tesoureiro e cobra ${TAX_GAIN} moedas`;
    case "strike":
      return `${who} diz ter a Sombra e ataca ${target}`;
    case "steal":
      return `${who} diz ter o Contrabandista e rouba de ${target}`;
    case "swap":
      return `${who} diz ter a Espiã e quer trocar cartas`;
  }
}

const LOSS_TEXT: Readonly<Record<LossReason, string>> = {
  coup: "no Golpe",
  strike: "para a Sombra",
  wrong_challenge: "por contestar errado",
  bluff: "por blefar",
};

/** What an action is called when somebody stops it. */
const STOPPED: Readonly<Record<ActionKind, string>> = {
  odd_job: "o Bico",
  aid: "a Ajuda do Porto",
  coup: "o Golpe",
  tax: "o Tesoureiro",
  strike: "a Sombra",
  steal: "o roubo",
  swap: "a troca",
};
export const actionWithArticle = (kind: ActionKind) => STOPPED[kind];

/** One line for the log, or null when it is not worth one. */
export function describeEvent(event: GameEvent, nameOf: NameOf): string | null {
  switch (event.type) {
    case "match_start":
      return `${nameOf(event.firstId)} começa`;
    case "declared":
      return declarationText({ actorId: event.playerId, kind: event.kind, targetId: event.targetId }, nameOf);
    case "block":
      return `${nameOf(event.playerId)} bloqueia dizendo ter ${CHARACTER_WITH_ARTICLE[event.character]}`;
    case "challenge":
      return `${nameOf(event.playerId)} contesta ${nameOf(event.claimantId)}`;
    case "revealed":
      return event.honest
        ? `${nameOf(event.claimantId)} tinha mesmo ${CHARACTER_WITH_ARTICLE[event.character]}`
        : `${nameOf(event.claimantId)} estava blefando`;
    case "lost":
      return `${nameOf(event.playerId)} perde ${CHARACTER_WITH_ARTICLE[event.character]} ${LOSS_TEXT[event.reason]}`;
    case "eliminated":
      return `${nameOf(event.playerId)} está fora`;
    case "gained":
      return `${nameOf(event.playerId)} ganha ${coinsText(event.coins)}`;
    case "stole":
      return `${nameOf(event.playerId)} leva ${coinsText(event.coins)} de ${nameOf(event.targetId)}`;
    case "exchanged":
      return `${nameOf(event.playerId)} trocou cartas com o baralho`;
    case "blocked":
      return `${nameOf(event.playerId)} impediu ${STOPPED[event.kind]}`;
    case "refunded":
      return `${nameOf(event.playerId)} recebe ${coinsText(event.coins)} de volta`;
    case "fizzled":
      return `${nameOf(event.playerId)} ficou sem alvo`;
    case "left":
      return `${nameOf(event.playerId)} saiu da partida`;
    case "game_over":
      return `${nameOf(event.winnerId)} venceu`;
    case "rejected":
      return null;
  }
}

export const claimedCharacter = (kind: ActionKind): Character | null => ACTION_RULES[kind].character;
