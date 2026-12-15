import { describe, expect, it } from "vitest";
import { getCard } from "./cards";
import { type ApplyResult, applyInput } from "./rules";
import {
  act, ctxWith, give, kick, makeState, mustOk, passAll, player,
} from "./test-helpers";
import { buildHostView, buildPlayerView, buildRanking, handActions } from "./views";
import type { CardAction, Input, PlayerView, State } from "./types";

const ALL_CARDS = [
  "pombo-de-praca", "boleto-vencido", "maldicao-wifi-caiu", "mod-bombado", "classe-brigao", "raca-elfo",
  "monstro-penetra", "capacete-de-panela", "colete-de-isopor", "chinelo-de-dedo", "geladeira-nas-costas",
  "vassoura-de-duas-maos", "pocao-energetico", "pocao-sebo-nas-canelas", "nivel-pix-errado",
];

function loaded(): State {
  const state = makeState();
  for (const id of state.order) give(state, id, ALL_CARDS);
  return state;
}

function scenarios(): [string, State][] {
  const setup = loaded();
  setup.phase = "setup";
  setup.ready = ["b"];
  const door = loaded();
  const trouble = loaded();
  kick(trouble, "classe-brigao");
  const combat = loaded();
  kick(combat, "pombo-de-praca");
  const helped = loaded();
  kick(helped, "pombo-de-praca");
  mustOk(act(helped, "a", { type: "ask_help", helperId: "b", share: 1 }));
  const flee = loaded();
  kick(flee, "boleto-vencido");
  passAll(flee);
  const charity = loaded();
  charity.phase = "charity";
  const low = loaded();
  player(low, "a").level = 9;
  const final = loaded();
  final.phase = "final";
  return [["setup", setup], ["door", door], ["trouble", trouble], ["combat", combat], ["help", helped], ["flee", flee], ["charity", charity], ["level 9", low], ["final", final]];
}

function inputFor(state: State, playerId: string, cardId: string, action: CardAction): Input {
  const other = state.order.find((id) => id !== playerId) as string;
  switch (action) {
    case "equip": return { type: "equip", cardId };
    case "play": return { type: "play_card", cardId };
    case "modifier": return { type: "play_card", cardId, target: { kind: "monster", index: 0 } };
    case "wandering": {
      // The wandering card and the monster both list the action; the input always carries the monster.
      const hand = (state.players[playerId] as State["players"][string]).hand;
      const monster = hand.find((id) => getCard(id).kind === "monster") ?? cardId;
      return { type: "play_card", cardId: getCard(cardId).kind === "monster" ? cardId : monster };
    }
    case "use_potion": return { type: "play_card", cardId, target: { kind: "player", playerId } };
    case "curse": return { type: "play_card", cardId, target: { kind: "player", playerId: other } };
    case "fight": return { type: "look_for_trouble", cardId };
    case "sell": return { type: "sell", cardIds: [cardId] };
  }
}

const clone = (state: State): State => structuredClone(state);
const okOf = (r: ApplyResult): boolean => r.ok;

describe("handActions consistency with applyInput", () => {
  it("every listed action is accepted", () => {
    for (const [name, base] of scenarios()) {
      for (const id of base.order) {
        for (const { card, actions } of handActions(base, id)) {
          for (const action of actions) {
            if (action === "sell") continue; // gold threshold is checked below
            const input = inputFor(base, id, card.id, action);
            const result = applyInput(clone(base), id, input, ctxWith());
            expect(okOf(result), `${name}/${id}/${card.id}/${action}`).toBe(true);
          }
        }
      }
    }
  });

  it("selling everything sellable is accepted when listed", () => {
    for (const [name, base] of scenarios()) {
      for (const id of base.order) {
        const sellable = handActions(base, id).filter((h) => h.actions.includes("sell")).map((h) => h.card.id);
        if (sellable.length === 0) continue;
        const result = applyInput(clone(base), id, { type: "sell", cardIds: sellable }, ctxWith());
        expect(okOf(result), `${name}/${id}`).toBe(true);
      }
    }
  });

  it("unlisted card actions are rejected", () => {
    const all: CardAction[] = ["equip", "play", "use_potion", "modifier", "wandering", "curse", "fight"];
    for (const [name, base] of scenarios()) {
      for (const id of base.order) {
        for (const { card, actions } of handActions(base, id)) {
          for (const action of all) {
            if (actions.includes(action)) continue;
            // only test the input kinds that make sense for the card kind
            const sensible =
              (action === "equip" && card.kind === "item") ||
              (action === "play" && (card.kind === "class" || card.kind === "race" || card.kind === "level_up")) ||
              (action === "use_potion" && card.kind === "potion") ||
              (action === "modifier" && card.kind === "modifier") ||
              (action === "wandering" && card.kind === "monster") ||
              (action === "curse" && card.kind === "curse") ||
              (action === "fight" && card.kind === "monster");
            if (!sensible) continue;
            const input = inputFor(base, id, card.id, action);
            const result = applyInput(clone(base), id, input, ctxWith());
            expect(okOf(result), `${name}/${id}/${card.id}/${action}`).toBe(false);
          }
        }
      }
    }
  });

  it("view flags match what applyInput accepts", () => {
    const probes: [keyof PlayerView, (state: State, id: string) => Input][] = [
      ["canKickDoor", () => ({ type: "kick_door" })],
      ["canLoot", () => ({ type: "loot" })],
      ["canEndTurn", () => ({ type: "end_turn" })],
      ["canPass", () => ({ type: "pass" })],
      ["canRollFlee", () => ({ type: "roll_flee" })],
      ["canAskHelp", (state, id) => ({ type: "ask_help", helperId: state.order.find((o) => o !== id) as string, share: 0 })],
    ];
    for (const [name, base] of scenarios()) {
      for (const id of base.order) {
        const view = buildPlayerView(base, id, 0);
        for (const [flag, probe] of probes) {
          const result = applyInput(clone(base), id, probe(base, id), ctxWith());
          expect(okOf(result), `${name}/${id}/${flag}`).toBe(Boolean(view[flag]));
        }
        const expected = view.charityCount;
        if (expected > 0) {
          const ids = base.players[id]?.hand.slice(0, expected) as string[];
          expect(okOf(applyInput(clone(base), id, { type: "charity", cardIds: ids }, ctxWith()))).toBe(true);
        } else {
          expect(okOf(applyInput(clone(base), id, { type: "charity", cardIds: [] }, ctxWith()))).toBe(false);
        }
        const helpAnswer = applyInput(clone(base), id, { type: "answer_help", accept: false }, ctxWith());
        expect(okOf(helpAnswer), `${name}/${id}/helpRequest`).toBe(view.helpRequest !== null);
        const unequipTarget = player(base, id).equipped[0] ?? "capacete-de-panela";
        const mgmt = clone(base);
        player(mgmt, id).equipped = [unequipTarget];
        expect(okOf(applyInput(mgmt, id, { type: "unequip", cardId: unequipTarget }, ctxWith()))).toBe(view.canManageItems);
      }
    }
  });
});

describe("action details", () => {
  it("lists fight only for the active player in trouble", () => {
    const state = loaded();
    kick(state, "classe-brigao");
    const mine = handActions(state, "a").find((h) => h.card.id === "pombo-de-praca");
    expect(mine?.actions).toEqual(["fight"]);
    expect(handActions(state, "b").find((h) => h.card.id === "pombo-de-praca")?.actions).toEqual([]);
  });

  it("marks the monster as wandering when a wandering card is held", () => {
    const state = loaded();
    kick(state, "pombo-de-praca");
    expect(handActions(state, "b").find((h) => h.card.id === "boleto-vencido")?.actions).toEqual(["wandering"]);
    player(state, "b").hand = ["boleto-vencido"];
    expect(handActions(state, "b")[0]?.actions).toEqual([]);
  });

  it("auto_flee potion is only usable by combatants; others still can use energizer", () => {
    const state = loaded();
    kick(state, "pombo-de-praca");
    expect(handActions(state, "a").find((h) => h.card.id === "pocao-sebo-nas-canelas")?.actions).toEqual(["use_potion"]);
    expect(handActions(state, "b").find((h) => h.card.id === "pocao-sebo-nas-canelas")?.actions).toEqual([]);
    expect(handActions(state, "b").find((h) => h.card.id === "pocao-energetico")?.actions).toEqual(["use_potion"]);
  });

  it("no sell in setup, none at level 9, none in combat", () => {
    const state = loaded();
    expect(handActions(state, "a").find((h) => h.card.id === "colete-de-isopor")?.actions).toEqual(["equip", "sell"]);
    state.phase = "setup";
    expect(handActions(state, "a").find((h) => h.card.id === "colete-de-isopor")?.actions).toEqual(["equip"]);
    state.phase = "door";
    player(state, "a").level = 9;
    expect(handActions(state, "a").find((h) => h.card.id === "colete-de-isopor")?.actions).toEqual(["equip"]);
  });

  it("returns nothing for unknown players", () => {
    expect(handActions(loaded(), "ghost")).toEqual([]);
  });
});

describe("views", () => {
  it("never leak other players' hands", () => {
    const state = loaded();
    const view = buildPlayerView(state, "a", 0);
    const json = JSON.stringify(view);
    expect(view.hand).toHaveLength(ALL_CARDS.length);
    for (const p of view.players) expect(p.handCount).toBe(ALL_CARDS.length);
    player(state, "b").hand = ["secret-marker"];
    expect(JSON.stringify(buildHostView(state, 0))).not.toContain("secret-marker");
    expect(json).not.toContain('"hand":[{"card":{"id":"secret');
    for (const p of buildHostView(state, 0).players) expect(p).not.toHaveProperty("hand");
  });

  it("spectators get a plain view", () => {
    const view = buildPlayerView(loaded(), "ghost", 0);
    expect(view).toMatchObject({
      seated: false, hand: [], canManageItems: false, canSell: false, canReady: false, curseTargets: [], canKickDoor: false, canLoot: false, canEndTurn: false,
      canPass: false, canAskHelp: false, helpRequest: null, canRollFlee: false, charityCount: 0, maxBuyLevel: 9,
    });
    expect(view.players).toHaveLength(3);
  });

  it("exposes ready ids, canReady, curse targets, canSell and requirement names", () => {
    const state = loaded();
    state.phase = "setup";
    state.ready = ["b"];
    expect(buildHostView(state, 0).readyIds).toEqual(["b"]);
    expect(buildPlayerView(state, "a", 0).canReady).toBe(true);
    expect(buildPlayerView(state, "b", 0).canReady).toBe(false);
    expect(buildPlayerView(state, "a", 0).canSell).toBe(false);
    expect(buildPlayerView(state, "a", 0).curseTargets).toEqual([]);
    state.phase = "door";
    expect(buildHostView(state, 0).readyIds).toEqual([]);
    player(state, "c").dead = true;
    const a = buildPlayerView(state, "a", 0);
    expect(a.curseTargets).toEqual(["b"]);
    expect(a.canSell).toBe(true);
    expect(buildPlayerView(state, "b", 0).canSell).toBe(false);
    player(state, "a").level = 9;
    expect(buildPlayerView(state, "a", 0).canSell).toBe(false);
    expect(buildHostView(state, 0).requirementNames["classe-brigao"]).toBe("Brigão de Bar");
  });

  it("describes combat power, modifiers, help and next flee", () => {
    const state = makeState();
    give(state, "b", ["mod-bombado"]);
    kick(state, "pombo-de-praca");
    mustOk(act(state, "b", { type: "play_card", cardId: "mod-bombado" }));
    mustOk(act(state, "a", { type: "ask_help", helperId: "c", share: 1 }));
    const view = buildPlayerView(state, "c", 0);
    expect(view.helpRequest).toEqual({ fighterId: "a", share: 1, maxShare: 2 }); // pombo 1 + bombado 1
    expect(view.combat?.monsters[0]).toMatchObject({ power: 6 });
    expect(view.combat?.monsters[0]?.modifiers.map((m) => m.id)).toEqual(["mod-bombado"]);
    expect(view.combat).toMatchObject({ monsterPower: 6, playerPower: 1, winning: false });
    expect(buildPlayerView(state, "a", 0).canAskHelp).toBe(false);
    mustOk(act(state, "c", { type: "answer_help", accept: true }));
    passAll(state);
    const flee = buildHostView(state, 0);
    expect(flee.phase).toBe("flee");
    expect(flee.combat?.nextFlee).toEqual({ playerId: "a", monsterCardId: "pombo-de-praca" });
  });

  it("marks autopilot only for humans in the set", () => {
    const state = makeState();
    player(state, "b").isBot = true;
    const view = buildHostView(state, 0, new Set(["a", "b"]));
    expect(view.players.map((p) => p.autopilot)).toEqual([true, false, false]);
  });

  it("charityCount follows the hand limit", () => {
    const state = loaded();
    state.phase = "charity";
    expect(buildPlayerView(state, "a", 0).charityCount).toBe(ALL_CARDS.length - 5);
    expect(buildPlayerView(state, "b", 0).charityCount).toBe(0);
  });
});

describe("ranking", () => {
  it("orders by level then kills, ties share the rank", () => {
    const state = makeState(["a", "b", "c", "d"]);
    state.phase = "final";
    player(state, "a").level = 5;
    player(state, "b").level = 7;
    player(state, "c").level = 5;
    player(state, "d").level = 5;
    player(state, "d").stats.monstersKilled = 3;
    const ranking = buildRanking(state);
    expect(ranking.map((r) => [r.playerId, r.rank])).toEqual([["b", 1], ["d", 2], ["a", 3], ["c", 3]]);
    expect(buildHostView(state, 0).ranking).toEqual(ranking);
  });

  it("is empty before the final", () => {
    expect(buildHostView(makeState(), 0).ranking).toEqual([]);
  });
});
