/** Secret planning and the resolution of each programmed action. */
import { add, bundle, covers, missing, subtract } from "./bundle";
import {
  ATELIER_COST,
  BRIDGE_COST,
  BRIDGES_PER_EDGE,
  INVENTION_COST,
  MAX_ACTIONS,
  WORKSHOP_COST,
  WORKSHOPS_PER_ISLE,
} from "./constants";
import { getEdge, getIsle } from "./map";
import {
  bridgesAt,
  buildingsAt,
  done,
  fail,
  networkOf,
  ownBuilding,
  placeBridge,
  prestigeOf,
  validAteliers,
  validBridges,
  validWorkshops,
  type Board,
  type Ctx,
  type Result,
} from "./network";
import { RESOURCE_NAME } from "./texts";
import {
  RESOURCES,
  type ActionKind,
  type ActionOption,
  type Bundle,
  type OrderCard,
  type OrderOption,
  type PlannedAction,
  type ResolvedAction,
  type Resource,
  type RoundPerks,
  type State,
} from "./types";

export const NO_PERKS: RoundPerks = {
  inventionsPlayed: 0,
  freeBridge: false,
  sealTrades: 0,
  voucher: false,
};

export function perksOf(state: State, playerId: string): RoundPerks {
  return state.perks[playerId] ?? NO_PERKS;
}

/** "Falta 1 Cobre e 1 Vidro", or null when `have` pays `cost`. */
export function missingText(have: Bundle, cost: Bundle): string | null {
  const lack = missing(have, cost);
  const parts = RESOURCES.filter((r) => lack[r] > 0).map((r) => `${lack[r]} ${RESOURCE_NAME[r]}`);
  if (parts.length === 0) return null;
  const last = parts.pop() as string;
  return `Falta ${parts.length ? `${parts.join(", ")} e ${last}` : last}`;
}

/** The order cost with the voucher: 1 unit less of its most demanded resource. */
export function voucherCost(card: OrderCard): Bundle {
  const top = RESOURCES.reduce(
    (best, r) => (card.cost[r] > card.cost[best] ? r : best),
    RESOURCES[0] as Resource,
  );
  return { ...card.cost, [top]: Math.max(0, card.cost[top] - 1) };
}

export function openOrder(state: State, orderId: string): OrderCard | null {
  const slot = state.orders.find((s) => s.card.id === orderId);
  return slot && slot.deliveredBy === null ? slot.card : null;
}

function baseCost(state: State, action: PlannedAction, perks: RoundPerks): Bundle {
  switch (action.kind) {
    case "bridge":
      return perks.freeBridge ? bundle() : { ...BRIDGE_COST };
    case "workshop":
      return { ...WORKSHOP_COST };
    case "atelier":
      return { ...ATELIER_COST };
    case "invention":
      return { ...INVENTION_COST };
    case "order": {
      const card = state.orders.find((s) => s.card.id === action.orderId)?.card;
      if (!card) return bundle();
      return perks.voucher ? voucherCost(card) : { ...card.cost };
    }
  }
}

/** Perks left after `action` used the ones it can use. */
function afterPerks(perks: RoundPerks, action: PlannedAction): RoundPerks {
  if (action.kind === "bridge") return { ...perks, freeBridge: false };
  if (action.kind === "order") return { ...perks, voucher: false };
  return perks;
}

/** Cost of each action of a plan, with the round perks spent in order. */
export function planCosts(
  state: State,
  playerId: string,
  plan: readonly PlannedAction[],
): Bundle[] {
  let perks = perksOf(state, playerId);
  return plan.map((action) => {
    const cost = baseCost(state, action, perks);
    perks = afterPerks(perks, action);
    return cost;
  });
}

/** Cost of what is still to resolve: an action already shown was paid (or cancelled). */
export function reserved(state: State, playerId: string): Bundle {
  const pending =
    state.phase === "resolution"
      ? state.resolutionQueue.filter((s) => s.playerId === playerId).map((s) => s.action)
      : (state.plans[playerId] ?? []);
  return planCosts(state, playerId, pending).reduce(add, bundle());
}
export function available(state: State, playerId: string): Bundle {
  return subtract(state.hands[playerId] ?? bundle(), reserved(state, playerId));
}

/** The board as it would be after these actions (planning only; nothing is mutated). */
export function boardAfter(board: Board, playerId: string, plan: readonly PlannedAction[]): Board {
  let { buildings, bridges } = board;
  for (const action of plan) {
    if (action.kind === "bridge") bridges = [...bridges, { edgeId: action.edgeId, playerId }];
    else if (action.kind === "workshop") {
      buildings = [...buildings, { nodeId: action.nodeId, playerId, kind: "workshop" }];
    } else if (action.kind === "atelier") {
      buildings = buildings.map((b) =>
        b.nodeId === action.nodeId && b.playerId === playerId ? { ...b, kind: "atelier" } : b,
      );
    }
  }
  return { buildings, bridges };
}

function inventionsLeft(state: State): number {
  return state.inventionDeck.length + state.inventionDiscard.length;
}

/** Why the map (not the money) forbids the action; pt-BR and public. */
export function illegal(
  state: State,
  board: Board,
  playerId: string,
  action: PlannedAction,
): string | null {
  switch (action.kind) {
    case "bridge": {
      const edge = getEdge(action.edgeId);
      if (!edge) return "Essa ligação não existe";
      const there = bridgesAt(board, edge.id);
      if (there.some((b) => b.playerId === playerId)) return "Já há uma ponte sua ali";
      if (there.length >= BRIDGES_PER_EDGE) return "A ligação já está cheia";
      const network = networkOf(board, playerId);
      return network.has(edge.a) || network.has(edge.b) ? null : "Longe da sua rede";
    }
    case "workshop": {
      if (!getIsle(action.nodeId)) return "Essa ilhota não existe";
      if (ownBuilding(board, playerId, action.nodeId)) return "Já há uma construção sua ali";
      if (buildingsAt(board, action.nodeId).length >= WORKSHOPS_PER_ISLE)
        return "A ilhota já está cheia";
      return networkOf(board, playerId).has(action.nodeId) ? null : "Longe da sua rede";
    }
    case "atelier":
      return ownBuilding(board, playerId, action.nodeId)?.kind === "workshop"
        ? null
        : "Precisa de uma oficina sua ali";
    case "order":
      return openOrder(state, action.orderId) ? null : "A encomenda já foi entregue";
    case "invention":
      return inventionsLeft(state) > 0 ? null : "Os inventos acabaram";
  }
}

/** Why `action` can't be appended to `plan`; null = it can. */
export function addBlocked(
  state: State,
  playerId: string,
  plan: readonly PlannedAction[],
  action: PlannedAction,
): string | null {
  if (plan.length >= MAX_ACTIONS) return `Você já programou ${MAX_ACTIONS} ações`;
  if (
    action.kind === "order" &&
    plan.some((p) => p.kind === "order" && p.orderId === action.orderId)
  ) {
    return "Essa encomenda já está no plano";
  }
  if (
    action.kind === "invention" &&
    plan.filter((p) => p.kind === "invention").length >= inventionsLeft(state)
  ) {
    return "Os inventos acabaram";
  }
  const why = illegal(state, boardAfter(state, playerId, plan), playerId, action);
  if (why) return why;
  const costs = planCosts(state, playerId, [...plan, action]);
  return missingText(state.hands[playerId] ?? bundle(), costs.reduce(add, bundle()));
}

export function addAction(state: State, playerId: string, action: PlannedAction): Result {
  const plan = state.plans[playerId] ?? [];
  const why = addBlocked(state, playerId, plan, action);
  if (why) return fail(why);
  state.plans[playerId] = [...plan, action];
  return done();
}

export function removeAction(state: State, playerId: string, index: number): Result {
  const plan = state.plans[playerId] ?? [];
  if (index >= plan.length) return fail("Essa ação não está no plano");
  const kept: PlannedAction[] = [];
  plan.forEach((action, i) => {
    if (i !== index && addBlocked(state, playerId, kept, action) === null) kept.push(action);
  });
  state.plans[playerId] = kept;
  return done();
}

const EMPTY_TARGETS: Record<"bridge" | "workshop" | "atelier", string> = {
  bridge: "Nenhuma ligação livre na sua rede",
  workshop: "Nenhuma ilhota livre ligada à sua rede",
  atelier: "Você não tem oficina para ampliar",
};

function targetsFor(board: Board, playerId: string, kind: ActionKind): string[] {
  if (kind === "bridge") return validBridges(board, playerId);
  if (kind === "workshop") return validWorkshops(board, playerId);
  if (kind === "atelier") return validAteliers(board, playerId);
  return [];
}

export function orderOptions(state: State, playerId: string): OrderOption[] {
  const plan = state.plans[playerId] ?? [];
  return state.orders
    .filter((s) => s.deliveredBy === null)
    .map(({ card }) => {
      const action: PlannedAction = { kind: "order", orderId: card.id };
      const costs = planCosts(state, playerId, [...plan, action]);
      return {
        orderId: card.id,
        cost: costs[costs.length - 1] as Bundle,
        blocked: addBlocked(state, playerId, plan, action),
      };
    });
}

function mapOption(
  state: State,
  playerId: string,
  kind: "bridge" | "workshop" | "atelier",
): ActionOption {
  const plan = state.plans[playerId] ?? [];
  const targets = targetsFor(boardAfter(state, playerId, plan), playerId, kind);
  const sample: PlannedAction =
    kind === "bridge" ? { kind, edgeId: targets[0] ?? "" } : { kind, nodeId: targets[0] ?? "" };
  const costs = planCosts(state, playerId, [...plan, sample]);
  const cost = costs[costs.length - 1] as Bundle;
  let blocked: string | null = null;
  if (plan.length >= MAX_ACTIONS) blocked = `Você já programou ${MAX_ACTIONS} ações`;
  else if (targets.length === 0) blocked = EMPTY_TARGETS[kind];
  else blocked = addBlocked(state, playerId, plan, sample);
  return { kind, cost, blocked, targets: blocked ? [] : targets };
}

export function actionOptions(state: State, playerId: string): ActionOption[] {
  const plan = state.plans[playerId] ?? [];
  const orders = orderOptions(state, playerId);
  const full = plan.length >= MAX_ACTIONS ? `Você já programou ${MAX_ACTIONS} ações` : null;
  const orderBlocked =
    full ??
    (orders.some((o) => o.blocked === null)
      ? null
      : (orders[0]?.blocked ?? "Nenhuma encomenda aberta"));
  return [
    mapOption(state, playerId, "bridge"),
    mapOption(state, playerId, "workshop"),
    mapOption(state, playerId, "atelier"),
    { kind: "order", cost: null, blocked: orderBlocked, targets: [] },
    {
      kind: "invention",
      cost: { ...INVENTION_COST },
      blocked: addBlocked(state, playerId, plan, { kind: "invention" }),
      targets: [],
    },
  ];
}

/* ------------------------------------------------------------------ resolution */

function spend(state: State, playerId: string, cost: Bundle): void {
  state.hands[playerId] = subtract(state.hands[playerId] ?? bundle(), cost);
}

function drawInvention(state: State, playerId: string, ctx: Ctx): void {
  if (state.inventionDeck.length === 0) {
    state.inventionDeck = shuffle(state.inventionDiscard, ctx.random);
    state.inventionDiscard = [];
  }
  const card = state.inventionDeck.pop();
  if (card) state.inventions[playerId] = [...(state.inventions[playerId] ?? []), card];
}

export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

function execute(state: State, playerId: string, action: PlannedAction, ctx: Ctx): void {
  switch (action.kind) {
    case "bridge":
      placeBridge(state, playerId, action.edgeId);
      break;
    case "workshop":
      state.buildings.push({ nodeId: action.nodeId, playerId, kind: "workshop" });
      break;
    case "atelier":
      state.buildings = boardAfter(state, playerId, [action]).buildings;
      break;
    case "invention":
      drawInvention(state, playerId, ctx);
      break;
    case "order": {
      const slot = state.orders.find((s) => s.card.id === action.orderId);
      if (!slot) return;
      slot.deliveredBy = playerId;
      state.ordersDelivered[playerId] = (state.ordersDelivered[playerId] ?? 0) + 1;
      state.orderPrestige[playerId] = (state.orderPrestige[playerId] ?? 0) + slot.card.prestige;
      break;
    }
  }
}

/** Takes the next queued action, revalidates it and applies it (nothing is paid when it fails). */
export function resolveNext(state: State, ctx: Ctx): ResolvedAction | null {
  const step = state.resolutionQueue.shift();
  if (!step) return null;
  const { playerId, slot, action } = step;
  const cost = baseCost(state, action, perksOf(state, playerId));
  const order =
    action.kind === "order"
      ? (state.orders.find((s) => s.card.id === action.orderId)?.card ?? null)
      : null;
  let reason = illegal(state, state, playerId, action);
  // Never says what is missing: hands are secret.
  if (!reason && !covers(state.hands[playerId] ?? bundle(), cost)) reason = "Não deu para pagar";
  const before = prestigeOf(state, playerId);
  if (!reason) {
    spend(state, playerId, cost);
    execute(state, playerId, action, ctx);
    state.perks[playerId] = afterPerks(perksOf(state, playerId), action);
  }
  const resolved: ResolvedAction = {
    playerId,
    slot,
    action,
    ok: reason === null,
    reason,
    order,
    prestigeGained: prestigeOf(state, playerId) - before,
  };
  state.resolved.push(resolved);
  return resolved;
}
