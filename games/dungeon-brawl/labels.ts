import type { IconName } from "@party-games/ui";
import type {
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

/** Tailwind classes (background gradient + text color) per card kind; all pass AA contrast. */
export const KIND_STYLE: Record<CardKind, { bg: string; text: string; ring: string }> = {
  monster: { bg: "bg-gradient-to-b from-red-800 to-red-950", text: "text-white", ring: "ring-red-300" },
  curse: { bg: "bg-gradient-to-b from-purple-800 to-fuchsia-950", text: "text-white", ring: "ring-fuchsia-300" },
  modifier: { bg: "bg-gradient-to-b from-orange-300 to-amber-500", text: "text-amber-950", ring: "ring-amber-100" },
  class: { bg: "bg-gradient-to-b from-sky-700 to-blue-950", text: "text-white", ring: "ring-sky-300" },
  race: { bg: "bg-gradient-to-b from-emerald-700 to-green-950", text: "text-white", ring: "ring-emerald-300" },
  wandering: { bg: "bg-gradient-to-b from-rose-700 to-pink-950", text: "text-white", ring: "ring-rose-300" },
  item: { bg: "bg-gradient-to-b from-amber-200 to-yellow-400", text: "text-yellow-950", ring: "ring-yellow-50" },
  potion: { bg: "bg-gradient-to-b from-teal-300 to-cyan-500", text: "text-cyan-950", ring: "ring-cyan-50" },
  level_up: { bg: "bg-gradient-to-b from-yellow-300 to-lime-400", text: "text-lime-950", ring: "ring-lime-50" },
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
      return `${signed(effect.value)} no combate`;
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
