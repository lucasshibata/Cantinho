/** Pure queries and accounts over the state: nothing here changes it. */
import {
  PROPERTIES,
  levelCost,
  mortgageValue,
  propertyAt,
  redeemCost,
  siblings,
  type Property,
} from "./board";
import {
  GROUP_RENT_PERCENT,
  HOTEL,
  LOT_RENT_PERCENT,
  TERMINAL_RENT,
  UTILITY_FACTOR,
} from "./constants";
import { money } from "./text";
import type { Debt, Holding, ManageAction, Seat, State } from "./types";

export const seatOf = (state: State, id: string): Seat | undefined =>
  state.seats.find((s) => s.playerId === id);

/** Seat still in the match. */
export function playingSeat(state: State, id: string): Seat | undefined {
  const seat = seatOf(state, id);
  return seat && seat.out === null ? seat : undefined;
}

export const playingSeats = (state: State): Seat[] => state.seats.filter((s) => s.out === null);

/** Everybody else still playing, in turn order starting after `id`. */
export function othersAfter(state: State, id: string): string[] {
  const at = state.seats.findIndex((s) => s.playerId === id);
  return [...state.seats.slice(at + 1), ...state.seats.slice(0, Math.max(0, at))]
    .filter((s) => s.out === null && s.playerId !== id)
    .map((s) => s.playerId);
}

export function holdingAt(state: State, id: number): Holding {
  const holding = state.holdings[id];
  if (!holding) throw new Error(`no holding ${id}`);
  return holding;
}

export const ownedBy = (state: State, playerId: string): Property[] =>
  PROPERTIES.filter((p) => holdingAt(state, p.id).ownerId === playerId);

/** How many of the siblings (color, terminals or utilities) the player has. */
const countOwned = (state: State, id: number, playerId: string): number =>
  siblings(id).filter((p) => holdingAt(state, p.id).ownerId === playerId).length;

export const hasGroup = (state: State, id: number, playerId: string): boolean =>
  countOwned(state, id, playerId) === siblings(id).length;

export const groupHasBuildings = (state: State, id: number): boolean =>
  siblings(id).some((p) => holdingAt(state, p.id).level > 0);

/** Rent of an owned property, 0 when nobody is charged. */
export function rentFor(state: State, id: number, dice: readonly [number, number] | null): number {
  const property = propertyAt(id);
  const holding = holdingAt(state, id);
  const owner = holding.ownerId;
  if (owner === null || holding.mortgaged) return 0;
  if (property.kind === "terminal") return TERMINAL_RENT[countOwned(state, id, owner) - 1] ?? 0;
  if (property.kind === "utility") {
    const sum = dice ? dice[0] + dice[1] : 0;
    return sum * (UTILITY_FACTOR[countOwned(state, id, owner) - 1] ?? 0);
  }
  const percent =
    holding.level === 0 && hasGroup(state, id, owner)
      ? GROUP_RENT_PERCENT
      : (LOT_RENT_PERCENT[holding.level] ?? 0);
  return (property.price * percent) / 100;
}

export function worthParts(
  state: State,
  playerId: string,
): { land: number; buildings: number; properties: number } {
  let land = 0;
  let buildings = 0;
  const owned = ownedBy(state, playerId);
  for (const p of owned) {
    const holding = holdingAt(state, p.id);
    land += holding.mortgaged ? mortgageValue(p.id) : p.price;
    buildings += holding.level * levelCost(p.id);
  }
  return { land, buildings, properties: owned.length };
}

/** Most the player can raise by selling and mortgaging everything. */
export function maxRaise(state: State, playerId: string): number {
  return ownedBy(state, playerId).reduce((sum, p) => {
    const holding = holdingAt(state, p.id);
    return (
      sum + (holding.level * levelCost(p.id)) / 2 + (holding.mortgaged ? 0 : mortgageValue(p.id))
    );
  }, 0);
}

export const debtTotal = (debt: Debt): number => debt.each * Math.max(1, debt.creditorIds.length);

/** Why the moment doesn't allow the action, whatever the property. */
function momentProblem(state: State, playerId: string, action: ManageAction): string | null {
  const raising = action === "sell" || action === "mortgage";
  const mine = state.turnId === playerId;
  switch (state.phase) {
    case "jail":
    case "roll":
    case "free":
      return mine ? null : "Só no seu turno";
    case "buy":
      if (!mine) return "Só no seu turno";
      return raising ? null : "Decida a compra primeiro";
    case "debt":
      if (state.debt?.debtorId !== playerId)
        return mine ? "Espere a dívida ser quitada" : "Só no seu turno";
      return raising ? null : "Quite a dívida primeiro";
    case "auction":
      return "Espere o leilão acabar";
    case "trade":
      return "Espere a troca terminar";
    case "show":
    case "order":
      return mine ? "Espere a animação terminar" : "Só no seu turno";
    default:
      return "A partida não está em andamento";
  }
}

/** Why the button is blocked (pt-BR); null = it can be used now. Rules and views use it. */
export function blockedReason(
  state: State,
  playerId: string,
  action: ManageAction,
  id: number,
): string | null {
  const seat = playingSeat(state, playerId);
  if (!seat) return "Você não está mais jogando";
  const holding = holdingAt(state, id);
  if (holding.ownerId !== playerId) return "Essa propriedade não é sua";
  const property = propertyAt(id);
  if ((action === "build" || action === "sell") && property.kind !== "lot") {
    return "Terminais e serviços não recebem construções";
  }
  const moment = momentProblem(state, playerId, action);
  if (moment) return moment;
  const group = siblings(id);
  const levelOf = (p: Property) => holdingAt(state, p.id).level;
  switch (action) {
    case "build": {
      if (!hasGroup(state, id, playerId)) return "Falta completar o grupo";
      if (group.some((p) => holdingAt(state, p.id).mortgaged))
        return "Quite as hipotecas do grupo antes";
      if (holding.level >= HOTEL) return "Já tem um hotel";
      const lowest = group.find((p) => levelOf(p) < holding.level);
      if (lowest) return `Construa primeiro em ${lowest.name}`;
      const cost = levelCost(id);
      return seat.cash < cost ? `Faltam ${money(cost - seat.cash)}` : null;
    }
    case "sell": {
      if (holding.level === 0) return "Não há construções aqui";
      const higher = group.find((p) => levelOf(p) > holding.level);
      return higher ? `Venda primeiro em ${higher.name}` : null;
    }
    case "mortgage":
      if (holding.mortgaged) return "Já está hipotecada";
      return groupHasBuildings(state, id) ? "Venda as construções do grupo antes" : null;
    case "redeem": {
      if (!holding.mortgaged) return "Não está hipotecada";
      const cost = redeemCost(id);
      return seat.cash < cost ? `Faltam ${money(cost - seat.cash)}` : null;
    }
  }
}
