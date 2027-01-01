import {
  ACHIEVEMENT_POINTS,
  CATEGORIES,
  MEAL_POINTS,
  RICE_COINS,
  SET_POINTS,
  SPRING_POINTS,
  TEMPLE_POINTS_PER_COIN,
  VIEWS,
  VIEW_PARTS,
  souvenirInfo,
  travelerInfo,
  type Ability,
  type Category,
  type SouvenirInfo,
  type ViewKind,
} from "./config";
import { SPACE_HINTS, plural } from "./text";
import type { MoveOption, PlayerView, SeatInfo } from "./types";

/* Pure decisions of the phone screen. */

export const abilityOf = (travelerId: string | null | undefined): Ability | null => travelerInfo(travelerId ?? "")?.ability ?? null;

/** Size of the ability when it is of this kind, otherwise 0. */
export function bonus(ability: Ability | null, kind: Ability["kind"]): number {
  return ability?.kind === kind ? ability.amount : 0;
}

/* ---------- Souvenirs ---------- */

type Counts = Record<Category, number>;

function countByCategory(itemIds: readonly string[]): Counts {
  const counts: Counts = { ceramics: 0, sweets: 0, fabrics: 0, amulets: 0 };
  for (const id of itemIds) {
    const item = souvenirInfo(id);
    if (item) counts[item.category] += 1;
  }
  return counts;
}

/** What one more souvenir of this category adds: the k-th of a category goes into the k-th set. */
function gainOf(counts: Counts, category: Category): number {
  const set = counts[category];
  const inSet = CATEGORIES.filter((c) => counts[c] > set).length;
  return SET_POINTS[inSet] ?? 0;
}

export interface Purchase {
  /** Points each item on display adds: in the chosen order, or on top of the choice. */
  values: Record<string, number>;
  points: number;
  cost: number;
}

export function purchase(owned: readonly string[], offered: readonly string[], selected: readonly string[], ability: Ability | null): Purchase {
  const counts = countByCategory(owned);
  const extra = bonus(ability, "souvenir_points");
  const values: Record<string, number> = {};
  let points = 0;
  let cost = 0;
  for (const id of selected) {
    const item = souvenirInfo(id);
    if (!item) continue;
    const value = gainOf(counts, item.category) + extra;
    counts[item.category] += 1;
    values[id] = value;
    points += value;
    cost += item.cost;
  }
  for (const id of offered) {
    const item = souvenirInfo(id);
    if (item && !selected.includes(id)) values[id] = gainOf(counts, item.category) + extra;
  }
  return { values, points, cost };
}

/** Adds or removes an item; refuses what the coins don't cover. */
export function toggleItem(selected: readonly string[], id: string, coins: number): string[] {
  if (selected.includes(id)) return selected.filter((s) => s !== id);
  const next = [...selected, id];
  const cost = next.reduce((sum, item) => sum + (souvenirInfo(item)?.cost ?? 0), 0);
  return cost <= coins ? next : [...selected];
}

export interface CollectionSet {
  slots: { category: Category; item: SouvenirInfo | null }[];
  points: number;
}

export function collectionSets(itemIds: readonly string[]): CollectionSet[] {
  const items = itemIds.flatMap((id) => souvenirInfo(id) ?? []);
  const byCategory = CATEGORIES.map((category) => ({ category, owned: items.filter((i) => i.category === category) }));
  const total = Math.max(0, ...byCategory.map((c) => c.owned.length));
  return Array.from({ length: total }, (_, set) => {
    const slots = byCategory.map(({ category, owned }) => ({ category, item: owned[set] ?? null }));
    const filled = slots.filter((s) => s.item).length;
    return { slots, points: SET_POINTS.slice(0, filled).reduce<number>((sum, p) => sum + p, 0) };
  });
}

/* ---------- Path ---------- */

const isView = (kind: string): kind is ViewKind => (VIEWS as readonly string[]).includes(kind);

export const occupantsAt = (seats: readonly SeatInfo[], position: number, exceptId: string): SeatInfo[] =>
  seats.filter((s) => s.position === position && s.playerId !== exceptId && !s.removed).sort((a, b) => a.slot - b.slot);

/** What a space offers to this seat, in one or two short sentences. */
export function spaceHint(option: Pick<MoveOption, "position" | "kind">, me: SeatInfo, seats: readonly SeatInfo[]): string {
  const ability = abilityOf(me.travelerId);
  const { kind } = option;
  if (isView(kind)) {
    const next = me.parts[kind] + 1;
    if (next > VIEW_PARTS[kind]) return "Sua pintura já está completa";
    const points = next + bonus(ability, "view_points");
    return `Parte ${next} de ${VIEW_PARTS[kind]} da pintura: vale ${plural(points, "ponto", "pontos")}`;
  }
  const extra = (k: Ability["kind"], text: (n: number) => string) => {
    const n = bonus(ability, k);
    return n > 0 ? `${SPACE_HINTS[kind]}. Sua habilidade: ${text(n)}` : SPACE_HINTS[kind];
  };
  switch (kind) {
    case "rice": {
      const n = bonus(ability, "rice_coins");
      return n > 0 ? `Ganhe ${RICE_COINS + n} moedas (com sua habilidade)` : SPACE_HINTS.rice;
    }
    case "spring": {
      const n = bonus(ability, "spring_points");
      return n > 0 ? `Ganhe ${SPRING_POINTS.map((p) => p + n).join(" ou ")} pontos (com sua habilidade)` : SPACE_HINTS.spring;
    }
    case "market":
      if (bonus(ability, "souvenir_points") > 0) return extra("souvenir_points", (n) => `+${plural(n, "ponto", "pontos")} por compra`);
      return extra("market_coins", (n) => `+${plural(n, "moeda", "moedas")} ao chegar`);
    case "temple":
      return extra("temple_gift", (n) => `a oferenda conta +${plural(n, "moeda", "moedas")}`);
    case "encounter":
      return extra("encounter_coins", (n) => `+${plural(n, "moeda", "moedas")}`);
    case "inn": {
      const meal = MEAL_POINTS + bonus(ability, "meal_points");
      const parts = [`Escolha um prato: ${meal} pontos`];
      const discount = bonus(ability, "meal_discount");
      if (discount > 0) parts.push(`você paga ${plural(discount, "moeda", "moedas")} a menos`);
      const first = bonus(ability, "first_inn_coins");
      const nobody = !seats.some((s) => s.playerId !== me.playerId && !s.removed && s.position >= option.position);
      if (first > 0 && nobody) parts.push(`+${plural(first, "moeda", "moedas")} por chegar primeiro`);
      return parts.join(". ");
    }
    default:
      return SPACE_HINTS[kind];
  }
}

export function blockedText(blocked: MoveOption["blocked"]): string | null {
  if (blocked === "full") return "Ocupada";
  return blocked === "no_coins" ? "Sem moedas" : null;
}

/* ---------- Turns and the leader ---------- */

/** Who everybody is waiting for. */
export function awaitedIds(view: Pick<PlayerView, "phase" | "seats" | "turnId">): string[] {
  if (view.phase === "pick") return view.seats.filter((s) => !s.travelerId && !s.removed).map((s) => s.playerId);
  return view.turnId && (view.phase === "move" || view.phase === "decide") ? [view.turnId] : [];
}

/** Label of the leader's button, or null when there is nothing to offer. */
export function leaderLabel(view: PlayerView, meId: string, nameOf: (id: string) => string): string | null {
  if (!view.canAutoPlay || !view.isLeader) return null;
  if (view.phase === "pick") return "Escolher por quem falta";
  const [waited] = awaitedIds(view);
  if (!waited) return null;
  return waited === meId ? "Jogar por mim" : `Jogar no lugar de ${nameOf(waited)}`;
}

/** Changes when my turn starts (to vibrate and to close what covers the screen). */
export function attentionKey(view: PlayerView, meId: string): string | null {
  if (view.phase === "pick") return view.offers.length > 0 ? "pick" : null;
  const mine = view.turnId === meId && (view.phase === "move" || view.phase === "decide");
  return mine ? `${view.phase}:${view.stepSeq}` : null;
}

export function turnText(view: PlayerView, meId: string, nameOf: (id: string) => string): string {
  switch (view.phase) {
    case "pick":
      return view.offers.length > 0 ? "Hora de escolher" : "Preparando a viagem";
    case "awards":
      return "Premiações";
    case "final":
      return "Fim da viagem";
    default:
      if (!view.turnId) return "Na estrada";
      return view.turnId === meId ? "Sua vez" : `Vez de ${nameOf(view.turnId)}`;
  }
}

/* ---------- Final ---------- */

export const ranking = (seats: readonly SeatInfo[]): SeatInfo[] =>
  [...seats].sort((a, b) => (a.place ?? 99) - (b.place ?? 99) || b.points - a.points);

/** Where the points came from; what can't be told apart from the seat goes together. */
export function breakdown(seat: SeatInfo): { label: string; points: number }[] {
  const souvenirs = collectionSets(seat.itemIds).reduce((sum, set) => sum + set.points, 0);
  const paintings = VIEWS.reduce((sum, v) => sum + (seat.parts[v] * (seat.parts[v] + 1)) / 2, 0);
  const meals = seat.dishIds.length * MEAL_POINTS;
  const awards = seat.awards * ACHIEVEMENT_POINTS;
  const offerings = seat.offered * TEMPLE_POINTS_PER_COIN;
  const rest = seat.points - souvenirs - paintings - meals - awards - offerings;
  // Negative means the guess above does not match the server: better show only the total.
  if (rest < 0) return [];
  return [
    { label: "Lembranças", points: souvenirs },
    { label: "Pinturas", points: paintings },
    { label: "Refeições", points: meals },
    { label: "Oferendas", points: offerings },
    { label: "Conquistas", points: awards },
    { label: "Fontes, devoção e outros", points: rest },
  ].filter((row) => row.points > 0);
}
