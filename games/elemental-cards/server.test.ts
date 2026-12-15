import { describe, expect, it } from "vitest";
import { createTestRoom, makePlayer } from "@party-games/game-sdk/testing";
import type { TestRoom } from "@party-games/game-sdk/testing";
import game from "./server";
import {
  CHOOSE_MS,
  FINAL_MS,
  REVEAL_MS,
  compareCards,
  dealHand,
  makeCard,
  matchWinners,
  parseInput,
} from "./rules";
import { seededRandom } from "@party-games/game-sdk/testing";
import type { Card, Element, State } from "./types";

function setup(seed = 1): TestRoom<State> {
  const room = createTestRoom(game, [makePlayer("a"), makePlayer("b")], { seed });
  game.onStart(room);
  return room;
}

function play(room: TestRoom<State>, id: string, cardId: string): void {
  const p = room.getPlayer(id);
  if (p) game.onInput(room, p, { type: "play", cardId });
}

/** Replaces both hands with known cards: a plays `a`, b plays `b` on each round. */
function rig(room: TestRoom<State>, a: Card[], b: Card[]): void {
  room.state.hands["a"] = a;
  room.state.hands["b"] = b;
  // Empty decks: rigged hands are never refilled (a refill could repeat a rigged card).
  room.state.decks["a"] = [];
  room.state.decks["b"] = [];
}

const c = (element: Element, value: number) => makeCard(element, value);

describe("compareCards", () => {
  it("water beats fire, fire beats ice, ice beats water", () => {
    expect(compareCards(c("water", 1), c("fire", 9))).toEqual({
      outcome: "win",
      reason: "element",
    });
    expect(compareCards(c("fire", 1), c("ice", 9)).outcome).toBe("win");
    expect(compareCards(c("ice", 1), c("water", 9)).outcome).toBe("win");
  });

  it("loses against the element that beats it", () => {
    expect(compareCards(c("fire", 9), c("water", 1)).outcome).toBe("lose");
    expect(compareCards(c("ice", 9), c("fire", 1)).outcome).toBe("lose");
    expect(compareCards(c("water", 9), c("ice", 1)).outcome).toBe("lose");
  });

  it("uses the number when the elements match", () => {
    expect(compareCards(c("fire", 7), c("fire", 3))).toEqual({ outcome: "win", reason: "value" });
    expect(compareCards(c("ice", 2), c("ice", 8))).toEqual({ outcome: "lose", reason: "value" });
  });

  it("draws on same element and number", () => {
    expect(compareCards(c("water", 5), c("water", 5))).toEqual({
      outcome: "draw",
      reason: "draw",
    });
  });
});

describe("parseInput", () => {
  it("accepts a valid card and rejects the rest", () => {
    expect(parseInput({ type: "play", cardId: "fire-5" })).toEqual({
      type: "play",
      cardId: "fire-5",
    });
    expect(parseInput({ type: "play", cardId: "fire-0" })).toBeNull();
    expect(parseInput({ type: "play", cardId: "fire-12" })).toEqual({
      type: "play",
      cardId: "fire-12",
    });
    expect(parseInput({ type: "play", cardId: "fire-13" })).toBeNull();
    expect(parseInput({ type: "play", cardId: "earth-3" })).toBeNull();
    expect(parseInput({ type: "play", cardId: "fire-3-1" })).toBeNull();
    expect(parseInput({ type: "play", cardId: 3 })).toBeNull();
    expect(parseInput({ type: "play" })).toBeNull();
    expect(parseInput({ type: "press" })).toBeNull();
    expect(parseInput(null)).toBeNull();
    expect(parseInput("play")).toBeNull();
  });
});

describe("dealHand", () => {
  it("deals 5 distinct cards", () => {
    const hand = dealHand(seededRandom(7));
    expect(hand).toHaveLength(5);
    expect(new Set(hand.map((x) => x.id)).size).toBe(5);
  });
});

describe("deck and refill", () => {
  it("each player owns a shuffled deck of every card (hand included)", () => {
    const room = setup(3);
    for (const id of ["a", "b"]) {
      const all = [...(room.state.hands[id] ?? []), ...(room.state.decks[id] ?? [])];
      expect(all).toHaveLength(36);
      expect(new Set(all.map((x) => x.id)).size).toBe(36);
    }
  });

  it("puts the top card of the deck in the slot of the played card", () => {
    const room = setup(4);
    const hand = [...(room.state.hands["a"] ?? [])];
    const played = hand[2];
    const top = room.state.decks["a"]?.[0];
    if (!played || !top) throw new Error("no card");
    play(room, "a", played.id);
    play(room, "b", room.state.hands["b"]?.[0]?.id ?? "");
    const after = room.state.hands["a"] ?? [];
    expect(after).toHaveLength(5);
    expect(after[2]).toEqual(top);
    expect(after.filter((_, i) => i !== 2)).toEqual(hand.filter((_, i) => i !== 2));
    expect(room.state.decks["a"]).toHaveLength(30);
  });

  it("keeps 5 distinct cards in hand every round and doesn't refill after the last", () => {
    const room = setup(5);
    for (let round = 1; round <= 5; round++) {
      for (const id of ["a", "b"]) {
        const hand = room.state.hands[id] ?? [];
        expect(hand).toHaveLength(5);
        expect(new Set(hand.map((x) => x.id)).size).toBe(5);
      }
      play(room, "a", room.state.hands["a"]?.[0]?.id ?? "");
      play(room, "b", room.state.hands["b"]?.[0]?.id ?? "");
      room.advance(REVEAL_MS);
    }
    expect(room.state.phase).toBe("final");
    expect(room.state.hands["a"]).toHaveLength(4);
  });
});

describe("duel flow", () => {
  it("is a two-player game", () => {
    expect(game.minPlayers).toBe(2);
    expect(game.maxPlayers).toBe(2);
  });

  it("starts round 1 with a hand of 5 each", () => {
    const room = setup();
    expect(room.state.phase).toBe("choosing");
    expect(room.state.round).toBe(1);
    expect(room.state.hands["a"]).toHaveLength(5);
    expect(room.state.hands["b"]).toHaveLength(5);
  });

  it("hides the opponent's card until the reveal", () => {
    const room = setup();
    rig(room, [c("fire", 5)], [c("ice", 1)]);
    play(room, "a", "fire-5");
    const pa = room.getPlayer("a");
    const pb = room.getPlayer("b");
    if (!pa || !pb) throw new Error("no player");
    expect(JSON.stringify(game.getHostView(room))).not.toContain("fire-5");
    const viewB = game.getPlayerView(room, pb);
    expect(viewB.opponentHasChosen).toBe(true);
    expect(JSON.stringify(viewB)).not.toContain("fire-5");
    expect(game.getPlayerView(room, pa).chosenCardId).toBe("fire-5");
  });

  it("reveals when both have chosen and scores the winner", () => {
    const room = setup();
    rig(room, [c("water", 1)], [c("fire", 9)]);
    play(room, "a", "water-1");
    expect(room.state.phase).toBe("choosing");
    play(room, "b", "fire-9");
    expect(room.state.phase).toBe("reveal");
    expect(room.state.wins).toEqual({ a: 1, b: 0 });
    expect(room.state.history[0]?.winnerId).toBe("a");
    expect(room.state.hands["a"]).toHaveLength(0);
  });

  it("ignores repeats, cards not in hand and strangers", () => {
    const room = setup();
    rig(room, [c("fire", 5), c("ice", 2)], [c("ice", 1)]);
    play(room, "a", "water-9");
    expect(room.state.chosen).toEqual({});
    play(room, "a", "fire-5");
    play(room, "a", "ice-2");
    expect(room.state.chosen).toEqual({ a: "fire-5" });
    play(room, "zzz", "ice-1");
    expect(room.state.chosen).toEqual({ a: "fire-5" });
  });

  it("ignores plays outside the choosing phase", () => {
    const room = setup();
    rig(room, [c("fire", 5), c("ice", 2)], [c("ice", 1), c("fire", 1)]);
    play(room, "a", "fire-5");
    play(room, "b", "ice-1");
    expect(room.state.phase).toBe("reveal");
    play(room, "a", "ice-2");
    expect(room.state.chosen).toEqual({});
  });

  it("plays a random card for whoever runs out of time", () => {
    const room = setup();
    const first = room.state.hands["a"]?.[0];
    if (!first) throw new Error("no card");
    play(room, "a", first.id);
    room.advance(CHOOSE_MS);
    expect(room.state.phase).toBe("reveal");
    const record = room.state.history[0];
    expect(record?.plays.find((p) => p.playerId === "b")?.auto).toBe(true);
    expect(record?.plays.find((p) => p.playerId === "a")?.auto).toBe(false);
  });

  it("reports a draw on equal cards and gives nobody a win", () => {
    const room = setup();
    rig(room, [c("fire", 4)], [c("fire", 4)]);
    play(room, "a", "fire-4");
    play(room, "b", "fire-4");
    expect(room.state.history[0]).toMatchObject({ winnerId: null, reason: "draw" });
    expect(room.state.wins).toEqual({ a: 0, b: 0 });
  });

  it("plays 5 rounds, then shows the final and scores wins", () => {
    const room = setup();
    // a always wins by element: water vs fire.
    rig(
      room,
      [1, 2, 3, 4, 5].map((v) => c("water", v)),
      [1, 2, 3, 4, 5].map((v) => c("fire", v)),
    );
    for (let v = 1; v <= 5; v++) {
      expect(room.state.round).toBe(v);
      play(room, "a", `water-${v}`);
      play(room, "b", `fire-${v}`);
      expect(room.state.phase).toBe("reveal");
      room.advance(REVEAL_MS);
    }
    expect(room.state.phase).toBe("final");
    expect(matchWinners(room.state)).toEqual(["a"]);
    expect(room.endedWith).toBeNull();
    room.advance(FINAL_MS);
    expect(room.endedWith).toEqual({ a: 5, b: 0 });
  });

  it("a tied match has no winner", () => {
    const room = setup();
    const mirror = () => [1, 2, 3, 4, 5].map((v) => c("fire", v));
    rig(room, mirror(), mirror());
    for (let v = 1; v <= 5; v++) {
      play(room, "a", `fire-${v}`);
      play(room, "b", `fire-${v}`);
      room.advance(REVEAL_MS);
    }
    expect(room.state.phase).toBe("final");
    expect(game.getHostView(room).winnerIds).toEqual([]);
    room.advance(FINAL_MS);
    expect(room.endedWith).toEqual({ a: 0, b: 0 });
  });

  it("ends the game early when a player leaves for good", () => {
    const room = setup();
    const pa = room.getPlayer("a");
    const remaining = room.players.filter((p) => p.id !== "b");
    room.setPlayers(remaining);
    if (!pa) throw new Error("no player");
    game.onPlayerLeave(room, makePlayer("b"), "left");
    expect(room.endedWith).toEqual({ a: 0 });
  });

  it("keeps going when a player only disconnects", () => {
    const room = setup();
    room.setPlayers([makePlayer("a"), makePlayer("b", { connected: false })]);
    game.onPlayerLeave(room, makePlayer("b", { connected: false }), "disconnected");
    expect(room.endedWith).toBeNull();
    room.advance(CHOOSE_MS);
    expect(room.state.phase).toBe("reveal");
  });

  it("shows spectators no hand", () => {
    const room = setup();
    const view = game.getPlayerView(room, makePlayer("spy"));
    expect(view.status).toBe("spectator");
    expect(view.hand).toEqual([]);
  });
});
