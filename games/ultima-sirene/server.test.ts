/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import { createTestRoom, makePlayer } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { FINAL_MS, SURVIVORS_MS } from "./constants";
import { parseInput } from "./rules";
import game from "./server";

const room = () => {
  const r = createTestRoom(game, [makePlayer("a", { isVip: true }), makePlayer("b")]);
  game.onStart(r);
  return r;
};

describe("server", () => {
  it("runs a whole match by its own clock until it ends the game", () => {
    const r = room();
    game.onInput(r, r.players[0]!, { type: "start" });
    r.advance(12 * (SURVIVORS_MS + 60_000));
    expect(r.state.phase).toBe("final");
    expect(r.announcedEndMs).toBe(FINAL_MS);
    r.advance(FINAL_MS);
    const won = r.state.result === "won" ? 1 : 0;
    expect(r.endedWith).toEqual({ a: won, b: won });
  });

  it("tells only about refused inputs, and lets only the VIP start", () => {
    const r = room();
    game.onInput(r, r.players[1]!, { type: "start" });
    expect(r.events).toEqual([{ type: "rejected", playerId: "b", message: "Só o VIP começa a partida" }]);
    expect(r.state.phase).toBe("setup");
  });

  it("gives each player a different character, the first one wins", () => {
    const r = room();
    const [a, b] = [r.players[0]!, r.players[1]!];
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
    expect(parseInput({ type: "move", to: "center", extra: 1 })).toEqual({ type: "move", to: "center" });
    expect(parseInput({ type: "open", door: "school|center" })).toEqual({ type: "open", door: "school|center" });
    for (const bad of [
      null,
      "start",
      [],
      { type: "nope" },
      { type: "move", to: "toString" },
      { type: "move", to: "moon" },
      { type: "open", door: "school|square" },
      { type: "character", character: "constructor" },
      { type: "drop", item: -1 },
      { type: "drop", item: 1.5 },
      { type: "attack", item: 1, place: "center" },
      { type: "use", item: 1, place: "moon" },
      { type: "ready", ready: "yes" },
      { type: "give", item: 1, toId: "" },
    ])
      expect(parseInput(bad)).toBeNull();
  });
});
