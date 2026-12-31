/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import { createTestRoom, makePlayer } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { ABSENT_SKIP_MS, FINAL_MS, ORDER_ROLL_MS, ORDER_SHOW_MS } from "./constants";
import { parseInput } from "./rules";
import game from "./server";
import { CENTER } from "./test-helpers";

const room = () => {
  const r = createTestRoom(game, [makePlayer("a", { isVip: true }), makePlayer("b")]);
  game.onStart(r);
  return r;
};

describe("server", () => {
  it("runs a whole match until it ends the game", () => {
    const r = room();
    game.onInput(r, r.players[0]!, { type: "setup_step", step: "characters" });
    game.onInput(r, r.players[0]!, { type: "start" });
    for (let i = 0; i < 2_000 && r.state.phase !== "final"; i++) {
      const current = r.players.find((p) => p.id === r.state.turn);
      if (current) game.onInput(r, current, { type: "end_turn" });
      else r.advance(1_000);
    }
    expect(r.state.phase).toBe("final");
    expect(r.announcedEndMs).toBe(FINAL_MS);
    r.advance(FINAL_MS);
    const won = r.state.result === "won" ? 1 : 0;
    expect(r.endedWith).toEqual({ a: won, b: won });
  });

  it("waits for who has the turn, but skips who disconnected", () => {
    const r = room();
    game.onInput(r, r.players[0]!, { type: "setup_step", step: "characters" });
    game.onInput(r, r.players[0]!, { type: "start" });
    for (let i = 0; i < 20 && r.state.phase !== "survivors"; i++)
      r.advance(ORDER_ROLL_MS + ORDER_SHOW_MS);
    const { turn } = r.state;
    r.advance(3_600_000);
    expect(r.state.turn).toBe(turn);
    const current = r.players.find((p) => p.id === turn)!;
    r.setPlayers(r.players.map((p) => (p === current ? { ...p, connected: false } : p)));
    game.onPlayerLeave(r, current, "disconnected");
    r.advance(ABSENT_SKIP_MS);
    expect(r.state.turn).not.toBe(turn);
  });

  it("tells only about refused inputs, and lets only the VIP start", () => {
    const r = room();
    game.onInput(r, r.players[1]!, { type: "start" });
    expect(r.events).toEqual([
      { type: "rejected", playerId: "b", message: "Só o VIP começa a partida" },
    ]);
    expect(r.state.phase).toBe("setup");
  });

  it("gives each player a different character, the first one wins", () => {
    const r = room();
    const [a, b] = [r.players[0]!, r.players[1]!];
    game.onInput(r, a, { type: "setup_step", step: "characters" });
    game.onInput(r, a, { type: "character", character: "dara" });
    game.onInput(r, b, { type: "character", character: "dara" });
    expect(r.state.picks.map((p) => p.character)).toEqual(["dara", null]);
    game.onInput(r, a, { type: "start" });
    expect(new Set(r.state.survivors.map((s) => s.character)).size).toBe(2);
    expect(r.state.survivors[0]?.character).toBe("dara");
  });

  it("ends the game when nobody is left", () => {
    const r = room();
    const [a, b] = [r.players[0]!, r.players[1]!];
    r.setPlayers([b]);
    game.onPlayerLeave(r, a, "left");
    expect(r.endedWith).toBeNull();
    r.setPlayers([]);
    game.onPlayerLeave(r, b, "left");
    expect(r.endedWith).toEqual({});
  });

  it("reads inputs strictly", () => {
    expect(parseInput({ type: "move", to: CENTER, extra: 1 })).toEqual({
      type: "move",
      to: CENTER,
    });
    expect(parseInput({ type: "decoy", place: CENTER })).toEqual({ type: "decoy", place: CENTER });
    expect(parseInput({ type: "open", door: `school|${CENTER}` })).toEqual({
      type: "open",
      door: `school|${CENTER}`,
    });
    for (const bad of [
      null,
      "start",
      [],
      { type: "nope" },
      { type: "move", to: "toString" },
      { type: "move", to: "moon" },
      { type: "decoy", place: "moon" },
      { type: "decoy" },
      { type: "open", door: "school|square" },
      { type: "character", character: "constructor" },
      { type: "drop", item: -1 },
      { type: "drop", item: 1.5 },
      { type: "attack", item: 1, place: CENTER },
      { type: "use", item: 1, place: "moon" },
      { type: "mission", mission: "constructor" },
      { type: "menu", menu: "start" },
      { type: "menu" },
      { type: "setup_step", step: "order" },
      { type: "give", item: 1, toId: "" },
    ])
      expect(parseInput(bad)).toBeNull();
  });
});
