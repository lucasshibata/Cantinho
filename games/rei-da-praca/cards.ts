/**
 * Card data of Rei da Praça (original content). Balance: tweak `cost`, numbers and `copies` here.
 * Safe to import from host and controller (no engine code).
 */
import type { CardDef, CardInstanceId } from "./types";

export const CARD_DEFS: readonly CardDef[] = [
  /* ------------------------------ "Já" (now) ------------------------------ */
  {
    id: "selfie-torcida",
    name: "Selfie com a Torcida",
    cost: 3,
    timing: "now",
    text: "+2 de Fama.",
    effect: { kind: "fame", amount: 2 },
    copies: 2,
  },
  {
    id: "viralizou",
    name: "Viralizou!",
    cost: 5,
    timing: "now",
    text: "+3 de Fama.",
    effect: { kind: "fame", amount: 3 },
    copies: 1,
  },
  {
    id: "marmita-reforcada",
    name: "Marmita Reforçada",
    cost: 3,
    timing: "now",
    text: "Cura 3 de Vida (vale até na Praça).",
    effect: { kind: "heal", amount: 3 },
    copies: 2,
  },
  {
    id: "rodizio-de-pizza",
    name: "Rodízio de Pizza",
    cost: 5,
    timing: "now",
    text: "Cura 5 de Vida (vale até na Praça).",
    effect: { kind: "heal", amount: 5 },
    copies: 1,
  },
  {
    id: "bueiro-explosivo",
    name: "Bueiro Explosivo",
    cost: 4,
    timing: "now",
    text: "Todos os outros monstros perdem 2 de Vida.",
    effect: { kind: "damage_others", amount: 2 },
    copies: 2,
  },
  {
    id: "terremoto-de-pagode",
    name: "Terremoto de Pagode",
    cost: 7,
    timing: "now",
    text: "Todos os outros monstros perdem 3 de Vida.",
    effect: { kind: "damage_others", amount: 3 },
    copies: 1,
  },
  {
    id: "fofoca-no-grupo",
    name: "Fofoca no Grupo da Família",
    cost: 4,
    timing: "now",
    text: "Você ganha 1 de Fama e todos os outros perdem 1.",
    effect: { kind: "fame_swing", gain: 1, othersLose: 1 },
    copies: 1,
  },
  {
    id: "invasao-da-praca",
    name: "Invasão da Praça",
    cost: 3,
    timing: "now",
    text: "Você entra na Praça (quem estava lá sai) e ganha 1 de Fama.",
    effect: { kind: "take_center", fame: 1 },
    copies: 1,
  },
  {
    id: "treta-generalizada",
    name: "Treta Generalizada",
    cost: 2,
    timing: "now",
    text: "+2 de Fama, mas você perde 2 de Vida.",
    effect: { kind: "fame_self_damage", fame: 2, damage: 2 },
    copies: 2,
  },
  /* ------------------------------ "Fixo" (keep) ------------------------------ */
  {
    id: "terceiro-braco",
    name: "Terceiro Braço",
    cost: 6,
    timing: "keep",
    text: "Você rola 1 dado a mais.",
    effect: { kind: "extra_die" },
    copies: 1,
  },
  {
    id: "paciencia-de-monge",
    name: "Paciência de Monge",
    cost: 4,
    timing: "keep",
    text: "Você pode rolar 1 vez a mais por vez.",
    effect: { kind: "extra_roll" },
    copies: 1,
  },
  {
    id: "barriga-de-chope",
    name: "Barriga de Chope",
    cost: 4,
    timing: "keep",
    text: "Sua Vida máxima sobe 2, e você cura 2 agora.",
    effect: { kind: "max_hp", amount: 2 },
    copies: 1,
  },
  {
    id: "soco-ingles",
    name: "Soco Inglês",
    cost: 5,
    timing: "keep",
    text: "Quando suas Pancadas causam dano, cada alvo perde 1 a mais.",
    effect: { kind: "bonus_damage", amount: 1 },
    copies: 1,
  },
  {
    id: "couraca-de-tatu",
    name: "Couraça de Tatu",
    cost: 5,
    timing: "keep",
    text: "Você ignora qualquer ataque de 1 de dano.",
    effect: { kind: "ignore_small_hits", upTo: 1 },
    copies: 1,
  },
  {
    id: "sopa-de-mae",
    name: "Sopa de Mãe",
    cost: 3,
    timing: "keep",
    text: "Quando seus Corações curam, cura 1 a mais.",
    effect: { kind: "bonus_heal", amount: 1 },
    copies: 1,
  },
  {
    id: "gato-na-rede",
    name: "Gato na Rede Elétrica",
    cost: 3,
    timing: "keep",
    text: "Quando você ganha Energia com os dados, ganha 1 a mais.",
    effect: { kind: "bonus_energy", amount: 1 },
    copies: 1,
  },
  {
    id: "colecionador",
    name: "Colecionador de Figurinhas",
    cost: 3,
    timing: "keep",
    text: "+1 de Fama em cada trinca de números que você marcar.",
    effect: { kind: "bonus_triples", amount: 1 },
    copies: 1,
  },
  {
    id: "liquidacao",
    name: "Liquidação",
    cost: 3,
    timing: "keep",
    text: "As cartas custam 1 a menos para você.",
    effect: { kind: "discount", amount: 1 },
    copies: 1,
  },
  {
    id: "poupanca",
    name: "Poupança",
    cost: 4,
    timing: "keep",
    text: "No fim da sua vez, se tiver 6 ou mais de Energia, +1 de Fama.",
    effect: { kind: "savings", threshold: 6, fame: 1 },
    copies: 1,
  },
  {
    id: "regeneracao-suspeita",
    name: "Regeneração Suspeita",
    cost: 4,
    timing: "keep",
    text: "No começo da sua vez, fora da Praça e da Avenida, cura 1.",
    effect: { kind: "regen", amount: 1 },
    copies: 1,
  },
  {
    id: "dono-do-pedaco",
    name: "Dono do Pedaço",
    cost: 3,
    timing: "keep",
    text: "+1 de Fama sempre que você entra na Praça ou na Avenida.",
    effect: { kind: "enter_bonus", fame: 1 },
    copies: 1,
  },
  {
    id: "pele-eletrica",
    name: "Pele Elétrica",
    cost: 3,
    timing: "keep",
    text: "Sempre que você perde Vida, ganha 1 de Energia.",
    effect: { kind: "energy_on_hit", amount: 1 },
    copies: 1,
  },
  {
    id: "fa-clube",
    name: "Fã-Clube",
    cost: 6,
    timing: "keep",
    text: "No começo da sua vez, fora da Praça e da Avenida, +1 de Fama.",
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

/** Definition id of a deck card: "selfie-torcida#2" -> "selfie-torcida". */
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
