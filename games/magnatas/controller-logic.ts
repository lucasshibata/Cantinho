import { JAIL, levelCost, mortgageValue, PROPERTIES, propertyAt, redeemCost, spaceOn, type Property } from "./board";
import { GROUP_RENT_PERCENT, LOT_RENT_PERCENT, TERMINAL_RENT, UTILITY_FACTOR } from "./constants";
import { money } from "./text";
import { propertyGroupName } from "./theme";
import type { Goods, ManageAction, PlayerView, PropertyInfo, SeatInfo, Trade } from "./types";

export type MainAction =
  | "setup"
  | "pick"
  | "tv"
  | "jail"
  | "roll"
  | "buy"
  | "free"
  | "auction"
  | "trade_answer"
  | "trade_wait"
  | "debt"
  | "watch"
  | "final";

/** What the "Jogo" tab has to show to this player. */
export function mainAction(view: PlayerView, meId: string): MainAction {
  if (view.phase === "setup") return "setup";
  if (view.phase === "pick") return "pick";
  if (view.phase === "final") return "final";
  if (view.phase === "show" || view.phase === "order") return "tv";
  if (view.spectator) return "watch";
  if (view.phase === "auction") return "auction";
  if (view.phase === "trade") {
    if (view.myTrade?.responderId === meId) return "trade_answer";
    return view.myTrade?.proposerId === meId ? "trade_wait" : "watch";
  }
  if (view.phase === "debt") return view.debt?.debtorId === meId ? "debt" : "watch";
  return view.actorId === meId ? view.phase : "watch";
}

const DECIDING: readonly MainAction[] = ["pick", "jail", "roll", "buy", "free", "auction", "trade_answer", "debt"];
export const isDeciding = (action: MainAction): boolean => DECIDING.includes(action);

/**
 * Changes when something needs the player right now (and the phone should go back to "Jogo").
 * Null = nothing does.
 */
export function focusKey(view: PlayerView, meId: string): string | null {
  const action = mainAction(view, meId);
  if (action === "auction") return `auction:${view.auction?.property ?? ""}`;
  if (action === "trade_answer") return `trade:${view.myTrade?.id ?? ""}`;
  if (action === "debt") return "debt";
  if (view.turnId === meId && (action === "jail" || action === "roll")) return `turn:${view.round}`;
  return null;
}

export const isAnimating = (view: PlayerView): boolean => view.phase === "show" || view.phase === "order";

/**
 * What the phone displays. During an animation the TV tells the news first, so the phone keeps the
 * last settled view (`settled`); what is allowed always comes from the live one.
 */
export function shownView(live: PlayerView, settled: PlayerView): PlayerView {
  if (!isAnimating(live) || isAnimating(settled)) return live;
  return {
    ...settled,
    phase: live.phase,
    stepSeq: live.stepSeq,
    actorId: live.actorId,
    remainingMs: null,
    blocked: live.blocked,
    proposeBlocked: live.proposeBlocked,
    untradable: live.untradable,
    myTrade: live.myTrade,
  };
}

/** Changes when the server answers or the match moves on: unlocks the buttons. */
export function viewSignature(view: PlayerView): string {
  return JSON.stringify([
    view.phase,
    view.stepSeq,
    view.log.at(-1)?.seq,
    view.seats.map((s) => [s.cash, s.token]),
    view.properties.map((p) => [p.ownerId, p.level, p.mortgaged]),
    view.auction,
    view.myTrade?.id,
    view.options,
  ]);
}

export function spaceLabel(seat: SeatInfo, layout: readonly number[]): string {
  if (seat.jailed) return "Na Detenção";
  if (seat.position === JAIL) return "Visitando a Detenção";
  return spaceOn(layout, seat.position).name;
}

export interface Perspective {
  iGive: Goods;
  iGet: Goods;
  otherId: string;
}

/** `give` and `want` of a trade are the proposer's: swaps them for the responder. */
export function perspective(trade: Trade, meId: string): Perspective {
  return trade.proposerId === meId
    ? { iGive: trade.give, iGet: trade.want, otherId: trade.responderId }
    : { iGive: trade.want, iGet: trade.give, otherId: trade.proposerId };
}

export const EMPTY_GOODS: Goods = { cash: 0, properties: [], jailCards: 0 };

export interface Draft {
  toId: string;
  give: Goods;
  want: Goods;
}

export interface Limits {
  cash: number;
  properties: number[];
  jailCards: number;
}

/** Everything a player could put in a trade. */
export function limitsOf(view: PlayerView, playerId: string): Limits {
  const seat = view.seats.find((s) => s.playerId === playerId);
  return {
    cash: seat?.cash ?? 0,
    jailCards: seat?.jailCards ?? 0,
    properties: view.properties
      .filter((p) => p.ownerId === playerId && !view.untradable.includes(p.id))
      .map((p) => p.id),
  };
}

const clamp = (value: number, max: number): number =>
  Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0;

/** Drops what a side no longer has (or may not trade). */
export function clampGoods(goods: Goods, limits: Limits): Goods {
  return {
    cash: clamp(goods.cash, limits.cash),
    jailCards: clamp(goods.jailCards, limits.jailCards),
    properties: goods.properties.filter((id) => limits.properties.includes(id)),
  };
}

export const isEmptyGoods = (goods: Goods): boolean =>
  goods.cash === 0 && goods.jailCards === 0 && goods.properties.length === 0;

/** A trade where neither side gives anything is not a trade. */
export const canSendDraft = (draft: Draft): boolean =>
  draft.toId !== "" && !(isEmptyGoods(draft.give) && isEmptyGoods(draft.want));

export const toggleProperty = (goods: Goods, id: number): Goods => ({
  ...goods,
  properties: goods.properties.includes(id)
    ? goods.properties.filter((p) => p !== id)
    : [...goods.properties, id],
});

/** Properties grouped by color (or kind), groups and members in board order. */
export function groupProperties(properties: readonly PropertyInfo[]): { name: string; items: PropertyInfo[] }[] {
  const names = [...new Set(PROPERTIES.map(propertyGroupName))];
  return names
    .map((name) => ({
      name,
      items: properties.filter((p) => propertyGroupName(propertyAt(p.id)) === name).sort((a, b) => a.id - b.id),
    }))
    .filter((group) => group.items.length > 0);
}

export function rentRows(property: Property): { label: string; value: string }[] {
  if (property.kind === "terminal")
    return TERMINAL_RENT.map((rent, i) => ({ label: `${i + 1} ${i ? "terminais" : "terminal"}`, value: money(rent) }));
  if (property.kind === "utility")
    return UTILITY_FACTOR.map((factor, i) => ({ label: `${i + 1} ${i ? "serviços" : "serviço"}`, value: `${factor} × dados` }));
  const at = (percent: number) => money((property.price * percent) / 100);
  const labels = ["Terreno", "1 casa", "2 casas", "3 casas", "4 casas", "Hotel"];
  const rows = LOT_RENT_PERCENT.map((percent, i) => ({ label: labels[i] ?? "", value: at(percent) }));
  rows.splice(1, 0, { label: "Grupo completo", value: at(GROUP_RENT_PERCENT) });
  return rows;
}

export function currentRentText(info: PropertyInfo, properties: readonly PropertyInfo[]): string {
  if (info.mortgaged) return "Hipotecada: não cobra";
  if (info.ownerId === null) return "Do banco";
  if (info.rent !== null) return `Aluguel ${money(info.rent)}`;
  const owned = properties.filter((p) => p.ownerId === info.ownerId && propertyAt(p.id).kind === "utility").length;
  return `Aluguel ${UTILITY_FACTOR[owned >= 2 ? 1 : 0]} × dados`;
}

export const MANAGE_LABEL: Readonly<Record<ManageAction, string>> = {
  build: "Construir",
  sell: "Vender",
  mortgage: "Hipotecar",
  redeem: "Quitar",
};

/** Cash of the action: negative is paid, positive received. */
export function manageAmount(action: ManageAction, id: number): number {
  switch (action) {
    case "build":
      return -levelCost(id);
    case "sell":
      return levelCost(id) / 2;
    case "mortgage":
      return mortgageValue(id);
    case "redeem":
      return -redeemCost(id);
  }
}

/** The buttons of a property: only lots build, and it is either mortgaged or not. */
export function manageActions(info: PropertyInfo): ManageAction[] {
  const mortgage: ManageAction = info.mortgaged ? "redeem" : "mortgage";
  return propertyAt(info.id).kind === "lot" ? ["build", "sell", mortgage] : [mortgage];
}
