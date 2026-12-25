/**
 * Card data of Rei das Lendas (original content). Balance: tweak `cost`, numbers and `copies` here.
 * Safe to import from host and controller (no engine code).
 */
import type { CardDef, CardInstanceId } from "./types";

export const CARD_DEFS: readonly CardDef[] = [
  /* ------------------------------ "Já" (now) ------------------------------ */
  {
    id: "canto-do-bardo",
    name: "Canto do Bardo",
    cost: 3,
    timing: "now",
    text: "+2 de Fama.",
    effect: { kind: "fame", amount: 2 },
    copies: 2,
  },
  {
    id: "profecia-do-oraculo",
    name: "Profecia do Oráculo",
    cost: 5,
    timing: "now",
    text: "+3 de Fama.",
    effect: { kind: "fame", amount: 3 },
    copies: 1,
  },
  {
    id: "ambrosia",
    name: "Ambrosia",
    cost: 3,
    timing: "now",
    text: "Cura 3 de Vida (vale até no Olimpo).",
    effect: { kind: "heal", amount: 3 },
    copies: 2,
  },
  {
    id: "nectar-dos-deuses",
    name: "Néctar dos Deuses",
    cost: 5,
    timing: "now",
    text: "Cura 5 de Vida (vale até no Olimpo).",
    effect: { kind: "heal", amount: 5 },
    copies: 1,
  },
  {
    id: "chuva-de-flechas",
    name: "Chuva de Flechas",
    cost: 4,
    timing: "now",
    text: "Todas as outras lendas perdem 2 de Vida.",
    effect: { kind: "damage_others", amount: 2 },
    copies: 2,
  },
  {
    id: "terremoto-titanico",
    name: "Terremoto Titânico",
    cost: 7,
    timing: "now",
    text: "Todas as outras lendas perdem 3 de Vida.",
    effect: { kind: "damage_others", amount: 3 },
    copies: 1,
  },
  {
    id: "intriga-dos-deuses",
    name: "Intriga dos Deuses",
    cost: 4,
    timing: "now",
    text: "Você ganha 1 de Fama e todos os outros perdem 1.",
    effect: { kind: "fame_swing", gain: 1, othersLose: 1 },
    copies: 1,
  },
  {
    id: "invasao-do-olimpo",
    name: "Invasão do Olimpo",
    cost: 3,
    timing: "now",
    text: "Você entra no Olimpo (quem estava lá sai) e ganha 1 de Fama.",
    effect: { kind: "take_center", fame: 1 },
    copies: 1,
  },
  {
    id: "desafio-aos-titas",
    name: "Desafio aos Titãs",
    cost: 2,
    timing: "now",
    text: "+2 de Fama, mas você perde 2 de Vida.",
    effect: { kind: "fame_self_damage", fame: 2, damage: 2 },
    copies: 2,
  },
  /* ------------------------------ "Fixo" (keep) ------------------------------ */
  {
    id: "cabeca-extra",
    name: "Cabeça Extra",
    cost: 6,
    timing: "keep",
    text: "Você rola 1 dado a mais.",
    effect: { kind: "extra_die" },
    copies: 1,
  },
  {
    id: "ampulheta-de-cronos",
    name: "Ampulheta de Cronos",
    cost: 4,
    timing: "keep",
    text: "Você pode rolar 1 vez a mais por vez.",
    effect: { kind: "extra_roll" },
    copies: 1,
  },
  {
    id: "coracao-de-gigante",
    name: "Coração de Gigante",
    cost: 4,
    timing: "keep",
    text: "Sua Vida máxima sobe 2, e você cura 2 agora.",
    effect: { kind: "max_hp", amount: 2 },
    copies: 1,
  },
  {
    id: "garras-de-bronze",
    name: "Garras de Bronze",
    cost: 5,
    timing: "keep",
    text: "Quando suas Pancadas causam dano, cada alvo perde 1 a mais.",
    effect: { kind: "bonus_damage", amount: 1 },
    copies: 1,
  },
  {
    id: "escamas-de-dragao",
    name: "Escamas de Dragão",
    cost: 5,
    timing: "keep",
    text: "Você ignora qualquer ataque de 1 de dano.",
    effect: { kind: "ignore_small_hits", upTo: 1 },
    copies: 1,
  },
  {
    id: "fonte-sagrada",
    name: "Fonte Sagrada",
    cost: 3,
    timing: "keep",
    text: "Quando seus Corações curam, cura 1 a mais.",
    effect: { kind: "bonus_heal", amount: 1 },
    copies: 1,
  },
  {
    id: "centelha-divina",
    name: "Centelha Divina",
    cost: 3,
    timing: "keep",
    text: "Quando você ganha Energia com os dados, ganha 1 a mais.",
    effect: { kind: "bonus_energy", amount: 1 },
    copies: 1,
  },
  {
    id: "pergaminho-antigo",
    name: "Pergaminho Antigo",
    cost: 3,
    timing: "keep",
    text: "+1 de Fama em cada trinca de números que você marcar.",
    effect: { kind: "bonus_triples", amount: 1 },
    copies: 1,
  },
  {
    id: "bolsa-de-hermes",
    name: "Bolsa de Hermes",
    cost: 3,
    timing: "keep",
    text: "As cartas custam 1 a menos para você.",
    effect: { kind: "discount", amount: 1 },
    copies: 1,
  },
  {
    id: "tesouro-do-dragao",
    name: "Tesouro do Dragão",
    cost: 4,
    timing: "keep",
    text: "No fim da sua vez, se tiver 6 ou mais de Energia, +1 de Fama.",
    effect: { kind: "savings", threshold: 6, fame: 1 },
    copies: 1,
  },
  {
    id: "renascer-das-cinzas",
    name: "Renascer das Cinzas",
    cost: 4,
    timing: "keep",
    text: "No começo da sua vez, fora do Olimpo e do Santuário, cura 1.",
    effect: { kind: "regen", amount: 1 },
    copies: 1,
  },
  {
    id: "coroa-de-louros",
    name: "Coroa de Louros",
    cost: 3,
    timing: "keep",
    text: "+1 de Fama sempre que você entra no Olimpo ou no Santuário.",
    effect: { kind: "enter_bonus", fame: 1 },
    copies: 1,
  },
  {
    id: "pele-de-tempestade",
    name: "Pele de Tempestade",
    cost: 3,
    timing: "keep",
    text: "Sempre que você perde Vida, ganha 1 de Energia.",
    effect: { kind: "energy_on_hit", amount: 1 },
    copies: 1,
  },
  {
    id: "poemas-epicos",
    name: "Poemas Épicos",
    cost: 6,
    timing: "keep",
    text: "No começo da sua vez, fora do Olimpo e do Santuário, +1 de Fama.",
    effect: { kind: "fame_start_outside", amount: 1 },
    copies: 1,
  },
];

const BY_ID: ReadonlyMap<string, CardDef> = new Map(CARD_DEFS.map((c) => [c.id, c]));

/** Definition by `CardDef.id`. Throws on an unknown id (a bug, never user input). */
export function getCardDef(defId: string): CardDef {
  const def = BY_ID.get(defId);
  if (!def) throw new Error(`Unknown card: ${defId}`);
  return def;
}

/** Definition id of a deck card: "canto-do-bardo#2" -> "canto-do-bardo". */
export function defIdOf(instanceId: CardInstanceId): string {
  const hash = instanceId.indexOf("#");
  return hash === -1 ? instanceId : instanceId.slice(0, hash);
}

export function cardDefOf(instanceId: CardInstanceId): CardDef {
  return getCardDef(defIdOf(instanceId));
}

/** Every physical card, unshuffled ("<id>#1", "<id>#2"...). */
export function buildDeckIds(): CardInstanceId[] {
  const ids: CardInstanceId[] = [];
  for (const def of CARD_DEFS) {
    for (let n = 1; n <= def.copies; n++) ids.push(`${def.id}#${n}`);
  }
  return ids;
}
