/** What the active player buys in their turn: bridges, bases, orders and invention cards. */
import { bundle, covers, missing, subtract } from "./bundle";
import { BASE_COST, BASE_DISTANCE, BRIDGE_COST, INVENTION_COST } from "./constants";
import {
  baseAt,
  boardMap,
  bridgeTaken,
  cloudIsFree,
  done,
  fail,
  networkOf,
  ownBases,
  record,
  shuffle,
  validBridges,
  validOutposts,
  type Ctx,
  type Result,
} from "./network";
import { BUILD_NAME, RESOURCE_NAME } from "./texts";
import {
  RESOURCES,
  type BaseKind,
  type BuildAction,
  type BuildKind,
  type BuildOption,
  type Bundle,
  type OrderCard,
  type OrderOption,
  type Resource,
  type State,
  type TurnPerks,
} from "./types";

export const NO_PERKS: TurnPerks = {
  inventionsPlayed: 0,
  freeBridge: false,
  sealTrades: 0,
  voucher: false,
};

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

/** What the action costs the active player now. */
export function costOf(state: State, action: BuildAction): Bundle {
  switch (action.kind) {
    case "bridge":
      return state.perks.freeBridge ? bundle() : { ...BRIDGE_COST };
    case "outpost":
    case "village":
    case "citadel":
      return { ...BASE_COST[action.kind] };
    case "invention":
      return { ...INVENTION_COST };
    case "order": {
      const card = state.orders.find((s) => s.card.id === action.orderId)?.card;
      if (!card) return bundle();
      return state.perks.voucher ? voucherCost(card) : { ...card.cost };
    }
  }
}

/** The base each upgrade needs. */
export const UPGRADES: Record<Exclude<BaseKind, "outpost">, BaseKind> = {
  village: "outpost",
  citadel: "village",
};

/** Why the board (not the money) forbids the action; pt-BR. */
function illegal(state: State, playerId: string, action: BuildAction): string | null {
  switch (action.kind) {
    case "bridge": {
      const edge = boardMap(state).edge(action.edgeId);
      if (!edge) return "Esse caminho não existe";
      if (bridgeTaken(state, edge.id)) return "Já há uma ponte ali";
      const network = networkOf(state, playerId);
      return network.has(edge.a) || network.has(edge.b) ? null : "Longe da sua rede";
    }
    case "outpost":
      if (!boardMap(state).cloud(action.cloudId)) return "Essa nuvem não existe";
      if (baseAt(state, action.cloudId)) return "Já há uma base nessa nuvem";
      if (!cloudIsFree(state, action.cloudId)) return "Perto demais de outra base";
      return networkOf(state, playerId).has(action.cloudId) ? null : "Longe da sua rede";
    case "village":
    case "citadel": {
      const base = baseAt(state, action.cloudId);
      const from = UPGRADES[action.kind];
      return base?.playerId === playerId && base.kind === from
        ? null
        : `Precisa de ${from === "outpost" ? "um Posto seu" : "uma Vila sua"} ali`;
    }
    case "order": {
      const slot = state.orders.find((s) => s.card.id === action.orderId);
      return slot && slot.deliveredBy === null ? null : "A encomenda já foi entregue";
    }
    case "invention":
      return state.inventionDeck.length + state.inventionDiscard.length > 0
        ? null
        : "Os inventos acabaram";
  }
}

export function buildBlocked(state: State, playerId: string, action: BuildAction): string | null {
  return (
    illegal(state, playerId, action) ??
    missingText(state.hands[playerId] ?? bundle(), costOf(state, action))
  );
}

function drawInvention(state: State, playerId: string, ctx: Ctx): void {
  if (state.inventionDeck.length === 0) {
    state.inventionDeck = shuffle(state.inventionDiscard, ctx.random);
    state.inventionDiscard = [];
  }
  const card = state.inventionDeck.pop();
  if (!card) return;
  state.inventions[playerId] = [...(state.inventions[playerId] ?? []), card];
  state.freshInventions.push(card.id);
}

/** Pays and applies one action of the active player (phase and turn are checked by the caller). */
export function build(state: State, playerId: string, action: BuildAction, ctx: Ctx): Result {
  const blocked = buildBlocked(state, playerId, action);
  if (blocked) return fail(blocked);
  state.hands[playerId] = subtract(state.hands[playerId] ?? bundle(), costOf(state, action));
  switch (action.kind) {
    case "bridge":
      state.bridges.push({ edgeId: action.edgeId, playerId });
      state.perks.freeBridge = false;
      record(state, playerId, action);
      break;
    case "outpost":
      state.bases.push({ cloudId: action.cloudId, playerId, kind: "outpost" });
      record(state, playerId, action);
      break;
    case "village":
    case "citadel": {
      const { cloudId, kind } = action;
      state.bases = state.bases.map((b) => (b.cloudId === cloudId ? { ...b, kind } : b));
      record(state, playerId, action);
      break;
    }
    case "invention":
      drawInvention(state, playerId, ctx);
      record(state, playerId, action);
      break;
    case "order": {
      const slot = state.orders.find((s) => s.card.id === action.orderId);
      if (!slot) break;
      slot.deliveredBy = playerId;
      state.ordersDelivered[playerId] = (state.ordersDelivered[playerId] ?? 0) + 1;
      state.orderPrestige[playerId] = (state.orderPrestige[playerId] ?? 0) + slot.card.prestige;
      state.perks.voucher = false;
      record(state, playerId, { kind: "order", card: slot.card });
      break;
    }
  }
  return done([{ type: "built", playerId, kind: action.kind }]);
}

/** Puts new cards where orders were delivered. */
export function refillOrders(state: State, ctx: Ctx): void {
  for (const slot of state.orders) {
    if (slot.deliveredBy === null) continue;
    state.orderDiscard.push(slot.card);
    if (state.orderDeck.length === 0) {
      state.orderDeck = shuffle(state.orderDiscard, ctx.random);
      state.orderDiscard = [];
    }
    slot.card = state.orderDeck.pop() as OrderCard;
    slot.deliveredBy = null;
  }
}

/* ------------------------------------------------------------------ options shown on the phone */

export function orderOptions(state: State, playerId: string): OrderOption[] {
  return state.orders
    .filter((s) => s.deliveredBy === null)
    .map(({ card }) => {
      const action: BuildAction = { kind: "order", orderId: card.id };
      return {
        orderId: card.id,
        cost: costOf(state, action),
        blocked: buildBlocked(state, playerId, action),
      };
    });
}

const NO_TARGET: Record<"bridge" | BaseKind, string> = {
  bridge: "Nenhum caminho livre na sua rede",
  // Every cloud of a network has a base or is next to one (the distance rule).
  outpost: `Perto demais de outra base. Faça mais uma ponte (mínimo de ${BASE_DISTANCE})`,
  village: "Você não tem Posto para melhorar",
  citadel: "Você não tem Vila para melhorar",
};

/** Every legal target of a map action, no matter the money. */
export function targetsOf(state: State, playerId: string, kind: "bridge" | BaseKind): string[] {
  if (kind === "bridge") return validBridges(state, playerId);
  if (kind === "outpost") return validOutposts(state, playerId);
  return ownBases(state, playerId, UPGRADES[kind]);
}

function mapOption(state: State, playerId: string, kind: "bridge" | BaseKind): BuildOption {
  const targets = targetsOf(state, playerId, kind);
  const cost = costOf(state, kind === "bridge" ? { kind, edgeId: "" } : { kind, cloudId: "" });
  const blocked =
    targets.length === 0 ? NO_TARGET[kind] : missingText(state.hands[playerId] ?? bundle(), cost);
  return { kind, cost, blocked, targets: blocked ? [] : targets };
}

export const BUILD_KINDS = Object.keys(BUILD_NAME) as readonly BuildKind[];

export function buildOptions(state: State, playerId: string): BuildOption[] {
  return BUILD_KINDS.map((kind) => {
    if (kind === "order") {
      const orders = orderOptions(state, playerId);
      const blocked = orders.some((o) => o.blocked === null)
        ? null
        : orders.length === 0
          ? "Nenhuma encomenda aberta"
          : "Faltam recursos";
      return { kind, cost: null, blocked, targets: [] };
    }
    if (kind === "invention") {
      const action: BuildAction = { kind };
      return {
        kind,
        cost: costOf(state, action),
        blocked: buildBlocked(state, playerId, action),
        targets: [],
      };
    }
    return mapOption(state, playerId, kind);
  });
}

/** Can the player pay `cost` right now? */
export const canPay = (state: State, playerId: string, cost: Bundle): boolean =>
  covers(state.hands[playerId] ?? bundle(), cost);
