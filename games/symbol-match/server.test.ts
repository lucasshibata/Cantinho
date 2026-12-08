import { describe, expect, it } from "vitest";
import { createTestRoom, makePlayer } from "@party-games/game-sdk/testing";
import type { TestRoom } from "@party-games/game-sdk/testing";
import game from "./server";
import { CARD_COUNT, DECK, SYMBOLS, SYMBOLS_PER_CARD, buildDeck } from "./deck";
import { FINAL_MS, PENALTY_MS, PILE_SIZE, READY_MS, parseInput, sharesSymbol } from "./rules";
import type { State } from "./types";

const ids = ["a", "b", "c"];

function setup(count = 2, seed = 1): TestRoom<State> {
  const room = createTestRoom(
    game,
    ids.slice(0, count).map((id) => makePlayer(id)),
    { seed },
  );
  game.onStart(room);
  room.advance(READY_MS);
  return room;
}

/** A symbol on both the player's top card and the center card. */
function commonSymbol(room: TestRoom<State>, id: string): number {
  const mine = room.state.piles[id]?.[0];
  if (mine === undefined) throw new Error("empty pile");
  const symbol = DECK[mine]?.find((s) => DECK[room.state.center]?.includes(s));
  if (symbol === undefined) throw new Error("no common symbol");
  return symbol;
}

/** A symbol on the player's top card that is NOT on the center card. */
function wrongSymbol(room: TestRoom<State>, id: string): number {
  const mine = room.state.piles[id]?.[0] ?? 0;
  const symbol = DECK[mine]?.find((s) => !DECK[room.state.center]?.includes(s));
  if (symbol === undefined) throw new Error("identical cards");
  return symbol;
}

function pick(room: TestRoom<State>, id: string, symbol: number, seq = room.state.seq): void {
  const p = room.getPlayer(id);
  if (p) game.onInput(room, p, { type: "pick", symbol, seq });
}

/** Makes `id` play every card of their pile correctly. */
function playUntilDone(room: TestRoom<State>, id: string): void {
  for (let i = 0; i < PILE_SIZE && room.state.phase === "playing"; i++) {
    pick(room, id, commonSymbol(room, id));
  }
}

describe("deck", () => {
  it("has 31 cards of 6 symbols and 31 symbols", () => {
    expect(DECK).toHaveLength(CARD_COUNT);
    expect(CARD_COUNT).toBe(31);
    for (const card of DECK) {
      expect(card).toHaveLength(SYMBOLS_PER_CARD);
      expect(new Set(card).size).toBe(SYMBOLS_PER_CARD);
    }
    expect(SYMBOLS).toHaveLength(31);
    expect(new Set(SYMBOLS.map((s) => s.emoji)).size).toBe(31);
    expect(new Set(DECK.flat()).size).toBe(31);
  });

  it("any two different cards share exactly one symbol", () => {
    const deck = buildDeck();
    for (let i = 0; i < deck.length; i++) {
      for (let j = i + 1; j < deck.length; j++) {
        const common = deck[i]?.filter((s) => deck[j]?.includes(s)) ?? [];
        expect(common).toHaveLength(1);
      }
    }
  });
});

describe("parseInput", () => {
  it("accepts a valid pick and rejects the rest", () => {
    expect(parseInput({ type: "pick", symbol: 3, seq: 0 })).toEqual({
      type: "pick",
      symbol: 3,
      seq: 0,
    });
    expect(parseInput({ type: "pick", symbol: 31, seq: 0 })).toBeNull();
    expect(parseInput({ type: "pick", symbol: -1, seq: 0 })).toBeNull();
    expect(parseInput({ type: "pick", symbol: 1.5, seq: 0 })).toBeNull();
    expect(parseInput({ type: "pick", symbol: 1, seq: -1 })).toBeNull();
    expect(parseInput({ type: "pick", symbol: "1", seq: 0 })).toBeNull();
    expect(parseInput({ type: "pick", symbol: 1 })).toBeNull();
    expect(parseInput({ type: "press" })).toBeNull();
    expect(parseInput(null)).toBeNull();
  });
});

describe("game", () => {
  it("supports 2 to 8 players", () => {
    expect(game.minPlayers).toBe(2);
    expect(game.maxPlayers).toBe(8);
  });

  it("deals a pile to each player and starts after the countdown", () => {
    const room = createTestRoom(game, [makePlayer("a"), makePlayer("b")]);
    game.onStart(room);
    expect(room.state.phase).toBe("ready");
    pick(room, "a", 0);
    expect(room.state.seq).toBe(0);
    room.advance(READY_MS);
    expect(room.state.phase).toBe("playing");
    expect(room.state.piles["a"]).toHaveLength(PILE_SIZE);
    expect(room.state.piles["b"]).toHaveLength(PILE_SIZE);
  });

  it("never deals the same card to two hands or to the center", () => {
    for (const count of [2, 3, 8]) {
      const room = createTestRoom(
        game,
        Array.from({ length: count }, (_, i) => makePlayer(`p${i}`)),
        { seed: count },
      );
      const cards = [room.state.center, ...Object.values(room.state.piles).flat()];
      expect(new Set(cards).size).toBe(cards.length);
      for (const pile of Object.values(room.state.piles)) {
        expect(pile).toHaveLength(room.state.pileSize);
      }
    }
  });

  it("a right pick moves the card to the center", () => {
    const room = setup();
    const mine = room.state.piles["a"]?.[0];
    const symbol = commonSymbol(room, "a");
    pick(room, "a", symbol);
    expect(room.state.center).toBe(mine);
    expect(room.state.piles["a"]).toHaveLength(PILE_SIZE - 1);
    expect(room.state.seq).toBe(1);
    expect(room.state.lastMatch).toMatchObject({ playerId: "a", symbol });
  });

  it("only the first of two simultaneous picks counts", () => {
    const room = setup();
    const seq = room.state.seq;
    const symA = commonSymbol(room, "a");
    const symB = commonSymbol(room, "b");
    pick(room, "a", symA, seq);
    pick(room, "b", symB, seq);
    expect(room.state.piles["a"]).toHaveLength(PILE_SIZE - 1);
    expect(room.state.piles["b"]).toHaveLength(PILE_SIZE);
    expect(room.state.lockedUntil["b"]).toBe(0);
  });

  it("a wrong pick locks the player out for a while", () => {
    const room = setup();
    // Find a seed-independent wrong symbol; the top card may equal the center card (rare).
    const symbol = wrongSymbol(room, "a");
    pick(room, "a", symbol);
    expect(room.state.piles["a"]).toHaveLength(PILE_SIZE);
    expect(room.events).toContainEqual({ type: "wrong", playerId: "a" });
    const player = room.getPlayer("a");
    if (!player) throw new Error("no player");
    expect(game.getPlayerView(room, player).status).toBe("locked");
    pick(room, "a", commonSymbol(room, "a"));
    expect(room.state.piles["a"]).toHaveLength(PILE_SIZE);
    room.advance(PENALTY_MS);
    expect(game.getPlayerView(room, player).status).toBe("playing");
    pick(room, "a", commonSymbol(room, "a"));
    expect(room.state.piles["a"]).toHaveLength(PILE_SIZE - 1);
  });

  it("a symbol only on the center card is wrong", () => {
    const room = setup();
    const mine = room.state.piles["a"]?.[0] ?? 0;
    const onlyCenter = DECK[room.state.center]?.find((s) => !DECK[mine]?.includes(s));
    if (onlyCenter === undefined) return;
    expect(sharesSymbol(mine, room.state.center, onlyCenter)).toBe(false);
    pick(room, "a", onlyCenter);
    expect(room.state.lockedUntil["a"]).toBeGreaterThan(0);
  });

  it("ignores picks of stale centers without penalty", () => {
    const room = setup();
    pick(room, "a", commonSymbol(room, "a"));
    pick(room, "b", 0, 0);
    expect(room.state.lockedUntil["b"]).toBe(0);
  });

  it("the first to empty the pile wins and scores", () => {
    const room = setup();
    playUntilDone(room, "a");
    expect(room.state.phase).toBe("final");
    expect(room.state.winnerId).toBe("a");
    expect(room.events).toContainEqual({ type: "game_over", winnerId: "a" });
    // No more picks after the end.
    pick(room, "b", 0);
    expect(room.state.lockedUntil["b"]).toBe(0);
    room.advance(FINAL_MS);
    expect(room.endedWith).toEqual({ a: PILE_SIZE * 10 + 50, b: 0 });
  });

  it("never leaks another player's pile", () => {
    const room = setup(3);
    const hostJson = JSON.stringify(game.getHostView(room));
    const pa = room.getPlayer("a");
    if (!pa) throw new Error("no player");
    const view = game.getPlayerView(room, pa);
    expect(view.myCard?.id).toBe(room.state.piles["a"]?.[0]);
    expect(view.opponents).toEqual([
      { playerId: "b", cardsLeft: PILE_SIZE },
      { playerId: "c", cardsLeft: PILE_SIZE },
    ]);
    const myTop = room.state.piles["b"]?.[0];
    expect(hostJson).not.toContain('"myCard"');
    expect(JSON.stringify(view)).not.toContain(`"piles"`);
    expect(myTop).toBeDefined();
  });

  it("ends when only one participant remains", () => {
    const room = setup();
    room.setPlayers(room.players.filter((p) => p.id !== "b"));
    game.onPlayerLeave(room, makePlayer("b"), "left");
    expect(room.endedWith).toEqual({ a: 0 });
  });

  it("keeps going when a player only disconnects", () => {
    const room = setup(3);
    game.onPlayerLeave(room, makePlayer("c", { connected: false }), "disconnected");
    expect(room.endedWith).toBeNull();
    expect(room.state.playerIds).toHaveLength(3);
  });

  it("continues with the others when one of three leaves", () => {
    const room = setup(3);
    room.setPlayers(room.players.filter((p) => p.id !== "c"));
    game.onPlayerLeave(room, makePlayer("c"), "left");
    expect(room.endedWith).toBeNull();
    expect(room.state.playerIds).toEqual(["a", "b"]);
  });

  it("spectators see the center but no card", () => {
    const room = setup();
    const view = game.getPlayerView(room, makePlayer("spy"));
    expect(view.status).toBe("spectator");
    expect(view.myCard).toBeNull();
    expect(view.center).not.toBeNull();
  });
});
