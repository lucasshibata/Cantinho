/** The Feira: offers, the bank and the invention cards. Every trade is atomic. */
import { add, bundle, covers, subtract, total } from "./bundle";
import {
  BANK_RATE,
  BANK_RATE_BAZAAR,
  BELLOWS_PICKS,
  BREEZE_YIELD,
  MAX_INVENTIONS_PER_ROUND,
  MAX_OPEN_OFFERS,
  SEAL_RATE,
  SEAL_TRADES,
} from "./constants";
import { getIsle, type Sector } from "./map";
import { activeIds, done, fail, notify, stormSector, yieldOf, type Result } from "./network";
import { missingText, perksOf } from "./planning";
import { RESOURCE_NAME } from "./texts";
import {
  RESOURCES,
  type Bundle,
  type InventionCard,
  type Offer,
  type Resource,
  type State,
} from "./types";

const handOf = (state: State, id: string): Bundle => state.hands[id] ?? bundle();

/** Cancels offers whose author can no longer pay them. */
export function pruneOffers(state: State): void {
  state.offers = state.offers.filter(
    (o) => !state.removedIds.includes(o.fromId) && covers(handOf(state, o.fromId), o.give),
  );
}

export function offerLimitBlocked(state: State, playerId: string): string | null {
  const open = state.offers.filter((o) => o.fromId === playerId).length;
  if (open >= MAX_OPEN_OFFERS) return `Você já tem ${MAX_OPEN_OFFERS} ofertas abertas`;
  return total(handOf(state, playerId)) === 0 ? "Você não tem o que oferecer" : null;
}

function offerProblem(
  state: State,
  fromId: string,
  toId: string | null,
  give: Bundle,
  want: Bundle,
): string | null {
  const limit = offerLimitBlocked(state, fromId);
  if (limit) return limit;
  if (toId !== null && (toId === fromId || !activeIds(state).includes(toId)))
    return "Essa guilda não está na mesa";
  if (total(give) === 0 || total(want) === 0) return "Os dois lados precisam ter algo";
  if (RESOURCES.some((r) => give[r] > 0 && want[r] > 0))
    return "O mesmo recurso está nos dois lados";
  return missingText(handOf(state, fromId), give);
}

function pushOffer(state: State, offer: Omit<Offer, "id" | "refusedBy">): void {
  state.nextId += 1;
  state.offers.push({ ...offer, id: `o${state.nextId}`, refusedBy: [] });
}

export function createOffer(
  state: State,
  fromId: string,
  toId: string | null,
  give: Bundle,
  want: Bundle,
): Result {
  const problem = offerProblem(state, fromId, toId, give, want);
  if (problem) return fail(problem);
  pushOffer(state, { fromId, toId, give, want, isCounter: false });
  return done();
}

export function cancelOffer(state: State, playerId: string, offerId: string): Result {
  const offer = state.offers.find((o) => o.id === offerId && o.fromId === playerId);
  if (!offer) return fail("Essa oferta não está mais aberta");
  state.offers = state.offers.filter((o) => o !== offer);
  return done();
}

/** The offer, if this player can see it and answer it. */
export function incomingOffer(state: State, playerId: string, offerId: string): Offer | null {
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer || offer.fromId === playerId || offer.refusedBy.includes(playerId)) return null;
  return offer.toId === null || offer.toId === playerId ? offer : null;
}

const GONE = "Essa oferta não está mais aberta";

export function acceptBlocked(state: State, playerId: string, offer: Offer): string | null {
  if (!covers(handOf(state, offer.fromId), offer.give)) return GONE;
  return missingText(handOf(state, playerId), offer.want);
}

export function acceptOffer(state: State, playerId: string, offerId: string, name: string): Result {
  const offer = incomingOffer(state, playerId, offerId);
  if (!offer) return fail(GONE);
  const blocked = acceptBlocked(state, playerId, offer);
  if (blocked) return fail(blocked);
  state.hands[offer.fromId] = add(subtract(handOf(state, offer.fromId), offer.give), offer.want);
  state.hands[playerId] = add(subtract(handOf(state, playerId), offer.want), offer.give);
  state.offers = state.offers.filter((o) => o !== offer);
  state.nextId += 1;
  state.trades.push({ id: `t${state.nextId}`, aId: offer.fromId, bId: playerId });
  notify(state, offer.fromId, "good", `${name} aceitou sua oferta`);
  pruneOffers(state);
  return done([{ type: "trade", aId: offer.fromId, bId: playerId }]);
}

/** Hides the offer from this player: a directed one disappears, a public one stays for the others. */
function dismiss(state: State, playerId: string, offer: Offer): void {
  if (offer.toId === null) offer.refusedBy.push(playerId);
  else state.offers = state.offers.filter((o) => o !== offer);
}

export function refuseOffer(state: State, playerId: string, offerId: string, name: string): Result {
  const offer = incomingOffer(state, playerId, offerId);
  if (!offer) return fail(GONE);
  dismiss(state, playerId, offer);
  notify(state, offer.fromId, "bad", `${name} recusou sua oferta`);
  return done();
}

export function counterOffer(
  state: State,
  playerId: string,
  offerId: string,
  give: Bundle,
  want: Bundle,
  name: string,
): Result {
  const offer = incomingOffer(state, playerId, offerId);
  if (!offer) return fail(GONE);
  const problem = offerProblem(state, playerId, offer.fromId, give, want);
  if (problem) return fail(problem);
  dismiss(state, playerId, offer);
  pushOffer(state, { fromId: playerId, toId: offer.fromId, give, want, isCounter: true });
  notify(state, offer.fromId, "good", `${name} fez uma contraproposta`);
  return done();
}

export function bankRate(state: State, playerId: string): number {
  if (perksOf(state, playerId).sealTrades > 0) return SEAL_RATE;
  return state.bazaarLinked.includes(playerId) ? BANK_RATE_BAZAAR : BANK_RATE;
}

export function bankTrade(state: State, playerId: string, give: Resource, get: Resource): Result {
  if (give === get) return fail("Escolha recursos diferentes");
  const rate = bankRate(state, playerId);
  const hand = handOf(state, playerId);
  if (hand[give] < rate) return fail(`Falta ${rate - hand[give]} ${RESOURCE_NAME[give]}`);
  state.hands[playerId] = { ...hand, [give]: hand[give] - rate, [get]: hand[get] + 1 };
  const perks = perksOf(state, playerId);
  if (perks.sealTrades > 0) state.perks[playerId] = { ...perks, sealTrades: perks.sealTrades - 1 };
  state.nextId += 1;
  state.trades.push({ id: `t${state.nextId}`, aId: playerId, bId: null });
  pruneOffers(state);
  return done([{ type: "trade", aId: playerId, bId: null }]);
}

/* ------------------------------------------------------------------ inventions */

/** Sectors where the player's buildings would produce with the Cata-vento. */
export function vaneSectors(state: State, playerId: string): Sector[] {
  const storm = stormSector(state);
  const sectors = state.buildings
    .filter((b) => b.playerId === playerId)
    .map((b) => getIsle(b.nodeId)?.sector)
    .filter((s): s is Sector => s !== undefined && s !== storm);
  return [...new Set(sectors)].sort();
}

export function inventionBlocked(
  state: State,
  playerId: string,
  card: InventionCard,
): string | null {
  if (state.phase !== "fair") return "Só na Feira";
  if (perksOf(state, playerId).inventionsPlayed >= MAX_INVENTIONS_PER_ROUND) {
    return "Só 1 invento por rodada";
  }
  if (card.kind === "vane" && vaneSectors(state, playerId).length === 0) {
    return "Nenhuma oficina sua fora da tempestade";
  }
  return null;
}

function blowVane(state: State, playerId: string, sector: Sector): void {
  const hand = { ...handOf(state, playerId) };
  for (const b of state.buildings) {
    const resource = state.isles[b.nodeId];
    if (b.playerId === playerId && getIsle(b.nodeId)?.sector === sector && resource) {
      hand[resource] += yieldOf(b, BREEZE_YIELD);
    }
  }
  state.hands[playerId] = hand;
}

export function playInvention(
  state: State,
  playerId: string,
  cardId: string,
  picks: readonly Resource[] | undefined,
  sector: Sector | undefined,
): Result {
  const cards = state.inventions[playerId] ?? [];
  const card = cards.find((c) => c.id === cardId);
  if (!card) return fail("Você não tem esse invento");
  const blocked = inventionBlocked(state, playerId, card);
  if (blocked) return fail(blocked);
  const perks = { ...perksOf(state, playerId) };
  if (card.kind === "bellows") {
    if (picks?.length !== BELLOWS_PICKS) return fail(`Escolha ${BELLOWS_PICKS} recursos`);
    const hand = { ...handOf(state, playerId) };
    for (const r of picks) hand[r] += 1;
    state.hands[playerId] = hand;
  } else if (card.kind === "vane") {
    if (sector === undefined || !vaneSectors(state, playerId).includes(sector))
      return fail("Escolha um setor seu");
    blowVane(state, playerId, sector);
  } else if (card.kind === "rope") perks.freeBridge = true;
  else if (card.kind === "seal") perks.sealTrades = SEAL_TRADES;
  else perks.voucher = true;
  perks.inventionsPlayed += 1;
  state.perks[playerId] = perks;
  state.inventions[playerId] = cards.filter((c) => c !== card);
  state.inventionDiscard.push(card);
  state.playedInventions.push({ playerId, kind: card.kind });
  return done([{ type: "invention_played", playerId, kind: card.kind }]);
}
