import { spaceAt } from "./board";
import { MAX_PROPOSALS, TRADE_MS } from "./constants";
import { addLog, pump, resumeTask, setWait, type Ctx } from "./flow";
import { groupHasBuildings, holdingAt, playingSeat } from "./property";
import type { Goods, State, Trade } from "./types";

/** Why the player can't propose a trade now (pt-BR); null = they can. */
export function proposeBlocked(state: State, playerId: string): string | null {
  if (!playingSeat(state, playerId)) return "Você não está mais jogando";
  if (state.turnId !== playerId) return "Só no seu turno";
  const open =
    state.phase === "jail" ||
    state.phase === "roll" ||
    state.phase === "free" ||
    (state.phase === "debt" && state.debt?.debtorId === playerId);
  if (!open) {
    if (state.phase === "trade") return "Já há uma troca na mesa";
    if (state.phase === "buy") return "Decida a compra primeiro";
    if (state.phase === "auction") return "Espere o leilão acabar";
    return "Agora não dá para negociar";
  }
  return state.proposals >= MAX_PROPOSALS
    ? `Você já fez ${MAX_PROPOSALS} propostas neste turno`
    : null;
}

const isEmpty = (goods: Goods) =>
  goods.cash === 0 && goods.jailCards === 0 && goods.properties.length === 0;

function sideProblem(state: State, ownerId: string, goods: Goods): string | null {
  const seat = playingSeat(state, ownerId);
  if (!seat) return "Essa pessoa não está mais jogando";
  if (!Number.isInteger(goods.cash) || goods.cash < 0 || goods.cash > seat.cash)
    return "Dinheiro insuficiente";
  if (
    !Number.isInteger(goods.jailCards) ||
    goods.jailCards < 0 ||
    goods.jailCards > seat.jailCards.length
  ) {
    return "Cartas Saída Livre insuficientes";
  }
  if (new Set(goods.properties).size !== goods.properties.length) return "Propriedade repetida";
  for (const id of goods.properties) {
    if (holdingAt(state, id).ownerId !== ownerId)
      return `${spaceAt(id).name} não é mais de quem oferece`;
    if (groupHasBuildings(state, id))
      return `Venda as construções do grupo de ${spaceAt(id).name} antes`;
  }
  return null;
}

/** `give` comes from the proposer, `want` from the responder. */
export function tradeProblem(state: State, trade: Omit<Trade, "id">): string | null {
  if (trade.proposerId === trade.responderId) return "Escolha outra pessoa";
  if (isEmpty(trade.give) && isEmpty(trade.want)) return "A troca está vazia";
  return (
    sideProblem(state, trade.proposerId, trade.give) ??
    sideProblem(state, trade.responderId, trade.want)
  );
}

const copy = (goods: Goods): Goods => ({
  cash: goods.cash,
  properties: [...goods.properties],
  jailCards: goods.jailCards,
});

function offer(
  state: State,
  ctx: Ctx,
  proposerId: string,
  responderId: string,
  give: Goods,
  want: Goods,
): void {
  state.trade = { id: ++state.seq, proposerId, responderId, give: copy(give), want: copy(want) };
  setWait(state, ctx, "trade", responderId, TRADE_MS);
}

/** Null = done; otherwise why it was refused (nothing changed). */
export function propose(
  state: State,
  ctx: Ctx,
  playerId: string,
  toId: string,
  give: Goods,
  want: Goods,
): string | null {
  const problem =
    proposeBlocked(state, playerId) ??
    tradeProblem(state, { proposerId: playerId, responderId: toId, give, want });
  if (problem) return problem;
  state.proposals++;
  state.tasks.unshift(resumeTask(state, ctx));
  offer(state, ctx, playerId, toId, give, want);
  return null;
}

function openTrade(state: State, playerId: string, tradeId: number): Trade | null {
  const trade = state.trade;
  return state.phase === "trade" && trade && trade.responderId === playerId && trade.id === tradeId
    ? trade
    : null;
}

export function counter(
  state: State,
  ctx: Ctx,
  playerId: string,
  tradeId: number,
  give: Goods,
  want: Goods,
): string | null {
  const trade = openTrade(state, playerId, tradeId);
  if (!trade) return "Essa proposta não está mais na mesa";
  const problem = tradeProblem(state, {
    proposerId: playerId,
    responderId: trade.proposerId,
    give,
    want,
  });
  if (problem) return problem;
  offer(state, ctx, playerId, trade.proposerId, give, want);
  return null;
}

/** Everything at once: both sides were already validated. */
function exchange(state: State, fromId: string, toId: string, goods: Goods): void {
  const from = playingSeat(state, fromId);
  const to = playingSeat(state, toId);
  if (!from || !to) return;
  from.cash -= goods.cash;
  to.cash += goods.cash;
  for (const id of goods.properties) holdingAt(state, id).ownerId = toId;
  to.jailCards.push(...from.jailCards.splice(0, goods.jailCards));
}

/** Closes the trade on the table and goes back to what was interrupted. */
export function closeTrade(state: State, ctx: Ctx, accept: boolean): void {
  const trade = state.trade;
  if (!trade) return;
  const { proposerId, responderId, give, want } = trade;
  if (!accept) addLog(state, { type: "trade_refused", playerId: proposerId, byId: responderId });
  else if (tradeProblem(state, trade))
    addLog(state, { type: "trade_void", playerId: proposerId, withId: responderId });
  else {
    // The cards of each side leave before the other side's arrive.
    const giverCards = playingSeat(state, proposerId)?.jailCards.splice(0, give.jailCards) ?? [];
    exchange(state, responderId, proposerId, want);
    exchange(state, proposerId, responderId, { ...give, jailCards: 0 });
    playingSeat(state, responderId)?.jailCards.push(...giverCards);
    addLog(state, {
      type: "traded",
      playerId: proposerId,
      withId: responderId,
      give: copy(give),
      want: copy(want),
    });
  }
  state.trade = null;
  pump(state, ctx);
}

export function answer(
  state: State,
  ctx: Ctx,
  playerId: string,
  tradeId: number,
  accept: boolean,
): string | null {
  if (!openTrade(state, playerId, tradeId)) return "Essa proposta não está mais na mesa";
  closeTrade(state, ctx, accept);
  return null;
}
