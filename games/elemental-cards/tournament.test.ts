import {
  createTestRoom,
  makeBot,
  makePlayer,
  simulateWithBots,
} from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { lostInRound } from "./bracket";
import { BRACKET_MS, FINAL_MS, REVEAL_MS, makeCard } from "./rules";
import game from "./server";
import type { Settings } from "./settings";
import type { Element, Input, State } from "./types";

function table(n: number, settings: Partial<Settings> = {}, seed = 1) {
  const room = createTestRoom(
    game,
    Array.from({ length: n }, (_, i) => makePlayer(`p${i}`, { isVip: i === 0 })),
    { seed },
  );
  game.onStart(room);
  const send = (id: string, input: Input) => {
    const player = room.getPlayer(id);
    if (player) game.onInput(room, player, input);
  };
  send("p0", { type: "configure", settings: { mode: "tournament", ...settings } });
  return { room, send };
}

type Table = ReturnType<typeof table>;

function fighters(state: State): [string, string] {
  const [a, b] = state.playerIds;
  if (!a || !b) throw new Error("nobody fighting");
  return [a, b];
}

/** One round of the current fight that `winner` takes. */
function round({ room, send }: Table, winner: string, element: Element = "water"): void {
  const loser = fighters(room.state).find((id) => id !== winner) ?? "";
  room.state.hands[winner]?.splice(0, 1, makeCard(element, 1));
  room.state.hands[loser]?.splice(0, 1, makeCard("fire", 1));
  send(winner, { type: "play", cardId: `${element}-1` });
  send(loser, { type: "play", cardId: "fire-1" });
  room.advance(REVEAL_MS);
}

/** Plays the whole current fight. */
function fight(t: Table, winner = fighters(t.room.state)[0]): void {
  t.send("p0", { type: "next_fight" });
  const n = t.room.state.fight;
  while (t.room.state.fight === n && t.room.state.phase !== "final") round(t, winner);
}

describe("setup", () => {
  it("only the VIP and the TV configure and start", () => {
    const { room, send } = table(4);
    send("p1", { type: "configure", settings: { bestOf: 7 } });
    send("p1", { type: "start" });
    expect(room.state.phase).toBe("setup");
    expect(room.state.settings.bestOf).toBe(5);
    game.onHostInput?.(room, { type: "configure", settings: { bestOf: 3 } });
    game.onHostInput?.(room, { type: "start" });
    expect(room.state.phase).toBe("bracket");
    expect(room.state.bestOf).toBe(3);
  });

  it("rejects settings that do not exist", () => {
    const parse = (settings: unknown) => game.parseInput({ type: "configure", settings });
    expect(parse({ bestOf: 5, handSize: 3 })).not.toBeNull();
    for (const bad of [{}, null, [], { bestOf: 4 }, { cheat: true }, { duelIds: ["a", "a"] }, { toString: 1 }]) {
      expect(parse(bad)).toBeNull();
    }
  });

  it("a tournament needs three players", () => {
    const { room, send } = table(2);
    send("p0", { type: "start" });
    expect(room.state.phase).toBe("setup");
  });

  it("a duel takes the chosen pair and draws the missing seat, people before bots", () => {
    const { room, send } = table(4, { mode: "duel", duelIds: ["p3", "p1"] });
    send("p0", { type: "start" });
    expect(room.state.playerIds).toEqual(["p3", "p1"]);

    const alone = createTestRoom(game, [makeBot("x"), makeBot("y"), makePlayer("h")]);
    game.onHostInput?.(alone, { type: "start" });
    expect(alone.state.playerIds).toContain("h");
  });
});

describe("tournament", () => {
  it("plays the bracket to a champion; the final is longer and the ranking follows the bracket", () => {
    const t = table(4, { bestOf: 3 });
    t.send("p0", { type: "start" });
    fight(t);
    fight(t);
    expect(t.room.state.bestOf).toBe(5);
    const [champion, runnerUp] = fighters(t.room.state);
    fight(t, champion);
    expect(t.room.state.phase).toBe("final");
    expect(t.room.state.championId).toBe(champion);
    t.room.advance(FINAL_MS);
    const scores = t.room.endedWith ?? {};
    const order = Object.keys(scores).sort((a, b) => (scores[b] ?? 0) - (scores[a] ?? 0));
    expect(order.slice(0, 2)).toEqual([champion, runnerUp]);
    expect(scores[order[2] ?? ""]).toBe(scores[order[3] ?? ""]);
  });

  it("who watches gets the cards of the round only when they are revealed", () => {
    const t = table(4, { bestOf: 3 });
    t.send("p0", { type: "start" });
    t.room.advance(BRACKET_MS);
    const { state } = t.room;
    const [a, b] = fighters(state);
    const watcher = t.room.getPlayer(state.participantIds.find((id) => id !== a && id !== b) ?? "");
    if (!watcher) throw new Error("nobody watching");
    const [mine, theirs] = [state.hands[a]?.[0], state.hands[b]?.[0]];
    if (!mine || !theirs) throw new Error("empty hand");
    t.send(a, { type: "play", cardId: mine.id });
    expect(game.getPlayerView(t.room, watcher)).toMatchObject({ roundReveal: null, hand: [] });
    t.send(b, { type: "play", cardId: theirs.id });
    const view = game.getPlayerView(t.room, watcher);
    expect(view.status).toBe("spectator");
    expect(view.roundReveal?.plays.map((p) => p.card)).toEqual([mine, theirs]);
    t.room.advance(REVEAL_MS);
    expect(game.getPlayerView(t.room, watcher).roundReveal).toBeNull();
  });

  it("a fight ends at the majority and draws do not count", () => {
    const t = table(3, { bestOf: 3, bigFinal: false });
    t.send("p0", { type: "start" });
    t.room.advance(BRACKET_MS);
    const [a] = fighters(t.room.state);
    round(t, a, "fire");
    expect(t.room.state.wins[a]).toBe(0);
    round(t, a);
    expect(t.room.state.phase).toBe("choosing");
    round(t, a);
    expect(t.room.state.phase).toBe("bracket");
    expect(t.room.state.lastFight).toMatchObject({ winnerId: a, score: [2, 0] });
  });

  it("only who is out of the fight guesses, and hits untie who fell together", () => {
    const t = table(4, { bestOf: 3 });
    t.send("p0", { type: "start" });
    const [a, b] = fighters(t.room.state);
    const [c, d] = t.room.state.participantIds.filter((id) => id !== a && id !== b) as [string, string];
    t.send(b, { type: "guess", playerId: a });
    t.send(c, { type: "guess", playerId: d });
    expect(t.room.state.guesses).toEqual({});
    t.send(c, { type: "guess", playerId: b });
    t.send(c, { type: "guess", playerId: a });
    fight(t, a);
    expect(t.room.state.guessHits).toEqual({ [c]: 1 });
    fight(t, d);
    fight(t, a);
    t.room.advance(FINAL_MS);
    const scores = t.room.endedWith ?? {};
    expect(scores[c]).toBeGreaterThan(scores[b] ?? 0);
    expect(scores[d]).toBeGreaterThan(scores[c] ?? 0);
  });

  it("whoever leaves loses by walkover, in the middle of a fight or waiting for one", () => {
    const t = table(4);
    t.send("p0", { type: "start" });
    const [a, b] = fighters(t.room.state);
    const [c, d] = t.room.state.participantIds.filter((id) => id !== a && id !== b) as [string, string];
    const leave = (id: string) => {
      const player = t.room.getPlayer(id) ?? makePlayer(id);
      t.room.setPlayers(t.room.players.filter((p) => p.id !== id));
      game.onPlayerLeave(t.room, player, "left");
    };
    leave(c);
    expect(t.room.state.playerIds).toEqual([a, b]);
    t.room.advance(BRACKET_MS);
    leave(a);
    // a lost to b, c had lost to d already: straight to the final.
    expect(t.room.state.phase).toBe("bracket");
    expect([...t.room.state.playerIds].sort()).toEqual([b, d].sort());
    leave(b);
    expect(t.room.state.championId).toBe(d);
    t.room.advance(FINAL_MS);
    expect(Object.keys(t.room.endedWith ?? {})).toEqual([d]);
  });

  it("shows the elements only when the setting is on, and never the numbers", () => {
    for (const openElements of [false, true]) {
      const t = table(3, { openElements });
      t.send("p0", { type: "start" });
      t.room.advance(BRACKET_MS);
      const host = game.getHostView(t.room);
      expect(host.players.every((p) => (p.elements !== null) === openElements)).toBe(true);
      expect(JSON.stringify(host)).not.toMatch(/(fire|water|ice)-\d/);
      const out = t.room.state.participantIds.find((id) => !t.room.state.playerIds.includes(id));
      const view = game.getPlayerView(t.room, makePlayer(out ?? ""));
      expect(view.hand).toEqual([]);
      expect(JSON.stringify(view)).not.toMatch(/(fire|water|ice)-\d/);
    }
  });

  it("bots finish tournaments of every size", () => {
    for (let n = 3; n <= 12; n++) {
      const room = createTestRoom(game, Array.from({ length: n }, (_, i) => makeBot(`b${i}`)), { seed: n });
      game.onHostInput?.(room, { type: "configure", settings: { mode: "tournament", bestOf: 7, handSize: 3 } });
      game.onHostInput?.(room, { type: "start" });
      simulateWithBots(game, room, { maxMs: 60 * 60_000 });
      expect(Object.keys(room.endedWith ?? {})).toHaveLength(n);
      const { bracket, championId } = room.state;
      expect(bracket && championId && lostInRound(bracket, championId)).toBeNull();
    }
  });
});
