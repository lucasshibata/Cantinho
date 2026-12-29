import { describe, expect, it } from "vitest";
import {
  canSendDraft,
  clampGoods,
  currentRentText,
  EMPTY_GOODS,
  focusKey,
  groupProperties,
  limitsOf,
  mainAction,
  manageActions,
  perspective,
  rentRows,
  shownView,
} from "./controller-logic";
import { PROPERTIES, STANDARD_LAYOUT, propertyAt } from "./board";
import type { PlayerView, PropertyInfo } from "./types";

/** The ones of the standard board. */
const IN_PLAY = PROPERTIES.filter((p) => STANDARD_LAYOUT.includes(p.id));

const info = (id: number, extra: Partial<PropertyInfo> = {}): PropertyInfo => ({
  id,
  ownerId: null,
  level: 0,
  mortgaged: false,
  rent: null,
  ...extra,
});

const view = (extra: Partial<PlayerView> = {}): PlayerView => ({
  phase: "roll",
  pickDone: false,
  options: { minutes: 60, startCash: 1500, auction: true, pot: false, shuffle: true, clock: true },
  seats: [
    { playerId: "a", token: 0, cash: 500, position: 0, jailed: false, jailCards: 1, out: null, properties: 2 },
    { playerId: "b", token: 1, cash: 900, position: 3, jailed: false, jailCards: 0, out: null, properties: 0 },
  ],
  layout: [...STANDARD_LAYOUT],
  properties: IN_PLAY.map((p) => info(p.id)),
  turnId: "a",
  actorId: "a",
  round: 1,
  again: false,
  stepSeq: 1,
  remainingMs: 1000,
  limitMs: 1000,
  dice: null,
  rollSeq: 0,
  motion: null,
  card: null,
  auction: null,
  trade: null,
  debt: null,
  pot: 0,
  matchRemainingMs: null,
  lastRound: false,
  log: [],
  standings: [],
  spectator: false,
  canConfigure: false,
  blocked: {},
  proposeBlocked: null,
  proposalsLeft: 3,
  untradable: [],
  myTrade: null,
  maxRaise: 0,
  ...extra,
});

const trade = {
  id: 1,
  proposerId: "a",
  responderId: "b",
  give: { cash: 10, properties: [1], jailCards: 0 },
  want: { cash: 0, properties: [3], jailCards: 1 },
};

describe("main action", () => {
  it("follows who has to decide", () => {
    expect(mainAction(view(), "a")).toBe("roll");
    expect(mainAction(view(), "b")).toBe("watch");
    expect(mainAction(view({ phase: "show" }), "a")).toBe("tv");
    expect(mainAction(view({ phase: "auction", actorId: null }), "b")).toBe("auction");
    expect(mainAction(view({ phase: "auction", spectator: true }), "b")).toBe("watch");
    expect(mainAction(view({ phase: "trade", myTrade: trade }), "a")).toBe("trade_wait");
    expect(mainAction(view({ phase: "trade", myTrade: trade }), "b")).toBe("trade_answer");
  });

  it("asks for attention at the start of the turn and on interruptions", () => {
    expect(focusKey(view(), "a")).toBe("turn:1");
    expect(focusKey(view({ phase: "free" }), "a")).toBeNull();
    expect(focusKey(view(), "b")).toBeNull();
    expect(focusKey(view({ phase: "trade", myTrade: trade }), "b")).toBe("trade:1");
  });
});

describe("holding the view", () => {
  it("keeps the old values during an animation", () => {
    const before = view();
    const live = view({ phase: "show", dice: [2, 3], stepSeq: 2, proposeBlocked: "Aguarde" });
    const shown = shownView(live, before);
    expect(shown.dice).toBeNull();
    expect(shown.phase).toBe("show");
    expect(shown.remainingMs).toBeNull();
    expect(shown.proposeBlocked).toBe("Aguarde");
  });

  it("shows what it has when mounted in the middle of one", () => {
    const live = view({ phase: "show", dice: [2, 3] });
    expect(shownView(live, live)).toBe(live);
  });
});

describe("trades", () => {
  it("swaps the sides for the responder", () => {
    expect(perspective(trade, "a")).toEqual({ iGive: trade.give, iGet: trade.want, otherId: "b" });
    expect(perspective(trade, "b")).toEqual({ iGive: trade.want, iGet: trade.give, otherId: "a" });
  });

  it("limits a side to what it has and may trade", () => {
    const limits = limitsOf(
      view({ properties: [info(1, { ownerId: "a" }), info(3, { ownerId: "a" })], untradable: [3] }),
      "a",
    );
    expect(limits).toEqual({ cash: 500, jailCards: 1, properties: [1] });
    expect(clampGoods({ cash: 999.5, properties: [1, 3], jailCards: 4 }, limits)).toEqual({
      cash: 500,
      properties: [1],
      jailCards: 1,
    });
    expect(clampGoods({ ...EMPTY_GOODS, cash: Number.NaN }, limits).cash).toBe(0);
  });

  it("refuses an empty trade but not a one-sided one", () => {
    expect(canSendDraft({ toId: "b", give: EMPTY_GOODS, want: EMPTY_GOODS })).toBe(false);
    expect(canSendDraft({ toId: "b", give: { ...EMPTY_GOODS, cash: 1 }, want: EMPTY_GOODS })).toBe(true);
  });
});

describe("properties", () => {
  it("groups in board order", () => {
    const groups = groupProperties(IN_PLAY.map((p) => info(p.id)).reverse());
    expect(groups.map((g) => g.name).slice(0, 3)).toEqual(["Marrom", "Terminais", "Ciano"]);
    expect(groups[0]?.items.map((p) => p.id)).toEqual([1, 3]);
  });

  it("builds the rent table", () => {
    expect(rentRows(propertyAt(19)).map((r) => r.value)).toEqual(["$20", "$40", "$100", "$300", "$600", "$800", "$1.000"]);
    expect(rentRows(propertyAt(5))).toHaveLength(4);
  });

  it("describes the current rent", () => {
    const utility = info(12, { ownerId: "a" });
    expect(currentRentText(utility, [utility])).toBe("Aluguel 4 × dados");
    expect(currentRentText(utility, [utility, info(27, { ownerId: "a" })])).toBe("Aluguel 10 × dados");
  });

  it("offers build only on lots", () => {
    expect(manageActions(info(1))).toEqual(["build", "sell", "mortgage"]);
    expect(manageActions(info(5, { mortgaged: true }))).toEqual(["redeem"]);
  });
});
