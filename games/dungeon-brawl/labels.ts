import type { IconName } from "@party-games/ui";
import type {
  AbilityId,
  Card,
  CardAction,
  CardKind,
  Effect,
  LogEntry,
  MonsterCard,
  Phase,
  Requirement,
  Slot,
} from "./types";

export const SLOT_LABEL: Record<Slot, string> = {
  head: "Cabeça",
  armor: "Armadura",
  feet: "Pés",
  hands: "Mãos",
};

export const SLOT_ICON: Record<Slot, IconName> = {
  head: "helmet",
  armor: "armor",
  feet: "boots",
  hands: "gloves",
};

export const KIND_LABEL: Record<CardKind, string> = {
  monster: "Monstro",
  curse: "Maldição",
  modifier: "Modificador",
  class: "Classe",
  race: "Raça",
  wandering: "Monstro errante",
  item: "Item",
  potion: "Poção",
  level_up: "Subir de nível",
};

export const KIND_ICON: Record<CardKind, IconName> = {
  monster: "monster",
  curse: "skull",
  modifier: "sparkles",
  class: "graduation",
  race: "dna",
  wandering: "walk",
  item: "sword",
  potion: "flask",
  level_up: "star",
};

/** Tailwind classes (flat background + text color) per card kind; all pass AA contrast. */
export const KIND_STYLE: Record<CardKind, { bg: string; text: string; ring: string }> = {
  monster: { bg: "bg-red-800", text: "text-white", ring: "ring-red-300" },
  curse: { bg: "bg-purple-800", text: "text-white", ring: "ring-fuchsia-300" },
  modifier: { bg: "bg-orange-300", text: "text-amber-950", ring: "ring-amber-100" },
  class: { bg: "bg-sky-700", text: "text-white", ring: "ring-sky-300" },
  race: { bg: "bg-emerald-700", text: "text-white", ring: "ring-emerald-300" },
  wandering: { bg: "bg-rose-700", text: "text-white", ring: "ring-rose-300" },
  item: { bg: "bg-amber-200", text: "text-yellow-950", ring: "ring-yellow-50" },
  potion: { bg: "bg-teal-300", text: "text-cyan-950", ring: "ring-cyan-50" },
  level_up: { bg: "bg-yellow-300", text: "text-lime-950", ring: "ring-lime-50" },
};

/** What each class/race ability does (shown on the card). */
export const ABILITY_TEXT: Record<AbilityId, string> = {
  wins_ties: "Vence o combate em caso de empate",
  cancel_first_curse: "Ignora a primeira maldição de cada turno",
  extra_treasure_solo: "+1 Tesouro ao vencer sem ajudante",
  sell_bonus: "Itens e poções valem +50% de ouro na venda",
  flee_bonus: "+1 nas rolagens de fuga",
  extra_big_item: "Carrega 2 Itens Grandes",
  hand_limit_6: "Mão de até 6 cartas",
  power_bonus: "+1 de poder em todo combate",
};

export const PHASE_LABEL: Record<Phase, string> = {
  setup: "Preparação",
  door: "Hora de chutar a porta",
  combat: "Combate!",
  flee: "Fuga!",
  trouble: "Procurar encrenca",
  charity: "Caridade",
  final: "Fim de jogo",
};

export const ACTION_LABEL: Record<CardAction, string> = {
  equip: "Equipar",
  play: "Jogar",
  use_potion: "Usar poção",
  modifier: "Aplicar no monstro",
  wandering: "Chamar monstro",
  curse: "Lançar maldição",
  fight: "Procurar encrenca com ele",
  sell: "Vender",
};

export const LOG_ICON: Record<LogEntry["kind"], IconName> = {
  door: "door",
  combat: "swords",
  curse: "skull",
  level: "star",
  item: "backpack",
  death: "deadly",
  help: "handshake",
  turn: "bell",
  info: "chat",
};

export function signed(value: number): string {
  return value > 0 ? `+${value}` : `${value}`;
}

function requirementLabel(req: Requirement): string {
  return "classId" in req ? `classe ${req.classId}` : `raça ${req.raceId}`;
}

/** Card name of the class/race when known, otherwise a readable fallback from the id. */
export function requirementName(req: Requirement, names: Record<string, string>): string {
  const id = "classId" in req ? req.classId : req.raceId;
  return names[id] ?? requirementLabel(req).replace(/-/g, " ");
}

const SLOT_WHERE: Record<Slot, string> = {
  head: "da cabeça",
  armor: "da armadura",
  feet: "dos pés",
  hands: "das mãos",
};

/** Describes one effect in pt-BR (what the card does). */
export function describeEffect(effect: Effect): string {
  switch (effect.type) {
    case "lose_levels":
      return `Perde ${effect.value} ${effect.value === 1 ? "nível" : "níveis"}`;
    case "gain_levels":
      return `Ganha ${effect.value} ${effect.value === 1 ? "nível" : "níveis"}`;
    case "lose_item": {
      const slot = effect.slot ? ` ${SLOT_WHERE[effect.slot]}` : "";
      if (effect.which === "all") return `Perde todos os itens${slot}`;
      return effect.which === "best" ? `Perde o melhor item${slot}` : `Perde um item${slot} ao acaso`;
    }
    case "lose_class":
      return "Perde a classe";
    case "lose_race":
      return "Perde a raça";
    case "discard_hand":
      return effect.count === "all"
        ? "Descarta a mão toda"
        : `Descarta ${effect.count} ${effect.count === 1 ? "carta" : "cartas"} da mão`;
    case "draw":
      return `Compra ${effect.count} ${effect.deck === "treasure" ? "tesouro(s)" : "carta(s) da masmorra"}`;
    case "death":
      return "Morre!";
    case "combat_bonus":
      return `${signed(effect.value)} para o lado escolhido no combate`;
    case "flee_bonus":
      return `${signed(effect.value)} para fugir`;
    case "auto_flee":
      return "Foge sem rolar dado";
  }
}

export function describeEffects(effects: Effect[]): string {
  return effects.map(describeEffect).join("; ");
}

/** Treasures a monster is worth with its modifiers. */
export function monsterTreasures(monster: MonsterCard, modifiers: Card[]): number {
  const delta = modifiers.reduce((sum, m) => sum + (m.kind === "modifier" ? m.treasureDelta : 0), 0);
  return Math.max(0, monster.treasures + delta);
}

export function totalTreasures(monsters: { card: Card; modifiers: Card[] }[]): number {
  return monsters.reduce(
    (sum, m) => sum + (m.card.kind === "monster" ? monsterTreasures(m.card, m.modifiers) : 0),
    0,
  );
}

/** Gold value of a card when sold (0 when not sellable). */
export function goldOf(card: Card): number {
  return card.kind === "item" || card.kind === "potion" ? card.gold : 0;
}
