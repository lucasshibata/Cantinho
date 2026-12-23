import { describe, expect, it } from "vitest";

import { createTestRoom, makePlayer } from "@party-games/game-sdk/testing";
import type { GamePlayer } from "@party-games/game-sdk";
import game from "./server";
import type { State } from "./server";
import { CONFIG } from "./config";
import { ADULT_PROMPTS, PROMPTS } from "./prompts";

const names = ["a", "b", "c", "d"];

function setup(count = 4, seed = 1) {
  const players = names.slice(0, count).map((id) => makePlayer(id));
  const room = createTestRoom(game, players, { seed });
  game.onStart(room);
  game.onHostInput?.(room, { type: "start", deck: "classic" });
  return { room, players };
}

type R = ReturnType<typeof setup>["room"];

function vote(room: R, voter: string, target: string): void {
  const player = room.getPlayer(voter);
  if (!player) throw new Error("unknown voter");
  game.onInput(room, player, { type: "vote", targetId: target });
}

function byId(players: readonly GamePlayer[], id: string): GamePlayer {
  const found = players.find((p) => p.id === id);
  if (!found) throw new Error(`missing ${id}`);
  return found;
}

const hostView = (room: R) => game.getHostView(room);
const playerView = (room: R, id: string) => game.getPlayerView(room, makePlayer(id));

describe("parseInput", () => {
  it("accepts a well-formed vote", () => {
    expect(game.parseInput({ type: "vote", targetId: "b", extra: 1 })).toEqual({
      type: "vote",
      targetId: "b",
    });
  });
  it("rejects malformed input", () => {
    for (const bad of [
      null,
      undefined,
      "vote",
      42,
      {},
      { type: "vote" },
      { type: "vote", targetId: 3 },
      { type: "vote", targetId: "" },
      { type: "vote", targetId: "x".repeat(CONFIG.maxIdLength + 1) },
      { type: "other", targetId: "b" },
    ]) {
      expect(game.parseInput(bad)).toBeNull();
    }
  });
});

describe("setup", () => {
  function waiting() {
    const players = [
      makePlayer("bot", { isBot: true }),
      makePlayer("a"),
      makePlayer("vip", { isVip: true }),
    ];
    const room = createTestRoom(game, players);
    game.onStart(room);
    return { room, players };
  }
  const start = (room: R, id: string, deck: "classic" | "adult") =>
    game.onInput(room, makePlayer(id), { type: "start", deck });

  it("validates the start input", () => {
    expect(game.parseInput({ type: "start", deck: "adult" })).toEqual({
      type: "start",
      deck: "adult",
    });
    expect(game.parseInput({ type: "start", deck: "other" })).toBeNull();
    expect(game.parseInput({ type: "start" })).toBeNull();
  });
  it("waits for the choice, without a timer", () => {
    const { room } = waiting();
    room.advance(10 * 60_000);
    expect(hostView(room)).toEqual({ phase: "setup" });
    vote(room, "a", "vip");
    expect(room.state.votes).toEqual({});
  });
  it("only the VIP chooses on the phone, and only once", () => {
    const { room } = waiting();
    expect(playerView(room, "a")).toMatchObject({ phase: "setup", canChoose: false });
    expect(playerView(room, "vip")).toMatchObject({ phase: "setup", canChoose: true });
    start(room, "a", "adult");
    expect(room.state.phase).toBe("setup");
    start(room, "vip", "adult");
    expect(room.state.phase).toBe("voting");
    const chosen = [...room.state.prompts];
    expect(chosen).toHaveLength(CONFIG.rounds);
    expect(chosen.every((p) => ADULT_PROMPTS.includes(p))).toBe(true);
    start(room, "vip", "classic");
    expect(room.state.prompts).toEqual(chosen);
  });
  it("the classic pack never brings adult prompts", () => {
    const { room } = waiting();
    game.onHostInput?.(room, { type: "start", deck: "classic" });
    expect(room.state.prompts.every((p) => PROMPTS.includes(p))).toBe(true);
  });
  it("another connected human chooses when the VIP drops", () => {
    const { room, players } = waiting();
    room.setPlayers(players.map((p) => (p.id === "vip" ? { ...p, connected: false } : p)));
    start(room, "a", "classic");
    expect(room.state.phase).toBe("voting");
  });
  it("the TV cannot vote", () => {
    const { room } = setup();
    game.onHostInput?.(room, { type: "vote", targetId: "a" });
    expect(room.state.votes).toEqual({});
  });
});

describe("prompts", () => {
  it("has enough distinct prompts", () => {
    expect(PROMPTS.length).toBeGreaterThanOrEqual(50);
    expect(ADULT_PROMPTS.length).toBeGreaterThanOrEqual(50);
    const all = [...PROMPTS, ...ADULT_PROMPTS];
    expect(new Set(all).size).toBe(all.length);
  });
  it("picks 6 distinct prompts per game", () => {
    const { room } = setup();
    expect(room.state.prompts).toHaveLength(CONFIG.rounds);
    expect(new Set(room.state.prompts).size).toBe(CONFIG.rounds);
  });
  it("is deterministic with the same seed and varies across seeds", () => {
    expect(setup(4, 7).room.state.prompts).toEqual(setup(4, 7).room.state.prompts);
    expect(setup(4, 7).room.state.prompts).not.toEqual(setup(4, 8).room.state.prompts);
  });
});

describe("voting validation", () => {
  it("ignores unknown targets and second votes", () => {
    const { room } = setup();
    vote(room, "a", "zzz");
    expect(room.state.votes).toEqual({});
    vote(room, "a", "b");
    vote(room, "a", "c");
    expect(room.state.votes).toEqual({ a: "b" });
  });
  it("allows voting for yourself", () => {
    const { room } = setup();
    vote(room, "a", "a");
    expect(room.state.votes).toEqual({ a: "a" });
  });
  it("ignores votes from spectators", () => {
    const { room } = setup();
    game.onInput(room, makePlayer("spec"), { type: "vote", targetId: "a" });
    expect(room.state.votes).toEqual({});
  });
  it("ignores votes outside the voting phase", () => {
    const { room } = setup();
    room.advance(CONFIG.votingMs);
    expect(room.state.phase).toBe("reveal");
    vote(room, "a", "b");
    expect(room.state.votes).toEqual({});
  });
  it("emits vote_cast without ids", () => {
    const { room } = setup();
    vote(room, "a", "b");
    expect(room.events).toContainEqual({ type: "vote_cast" });
    expect(room.events).toContainEqual({ type: "round_start", round: 1 });
  });
});

describe("round flow", () => {
  it("ends voting early when everyone voted", () => {
    const { room } = setup();
    vote(room, "a", "b");
    vote(room, "b", "c");
    vote(room, "c", "b");
    expect(room.state.phase).toBe("voting");
    vote(room, "d", "b");
    expect(room.state.phase).toBe("reveal");
    expect(room.events).toContainEqual({ type: "reveal" });
  });
  it("ends at timeout when someone did not vote", () => {
    const { room } = setup();
    vote(room, "a", "b");
    room.advance(CONFIG.votingMs - 1);
    expect(room.state.phase).toBe("voting");
    room.advance(1);
    expect(room.state.phase).toBe("reveal");
  });
  it("does not wait for disconnected players", () => {
    const { room, players } = setup();
    vote(room, "a", "b");
    vote(room, "b", "c");
    vote(room, "c", "b");
    const d = byId(players, "d");
    room.setPlayers(players.map((p) => (p.id === "d" ? { ...p, connected: false } : p)));
    game.onPlayerLeave(room, { ...d, connected: false }, "disconnected");
    expect(room.state.phase).toBe("reveal");
  });
  it("runs 6 rounds, then final, then endGame with every participant", () => {
    const { room } = setup();
    for (let r = 1; r <= CONFIG.rounds; r++) {
      expect(room.state.round).toBe(r);
      vote(room, "a", "b");
      vote(room, "c", "b");
      room.advance(CONFIG.votingMs);
      room.advance(CONFIG.revealMs);
    }
    expect(room.state.phase).toBe("final");
    expect(room.endedWith).toBeNull();
    room.advance(CONFIG.finalMs);
    // per round: a and c earn 100, b earns 50
    expect(room.endedWith).toEqual({ a: 600, b: 300, c: 600, d: 0 });
  });
});

describe("scoring", () => {
  it("rewards majority voters and the elected player", () => {
    const { room } = setup();
    vote(room, "a", "b");
    vote(room, "c", "b");
    vote(room, "d", "a");
    vote(room, "b", "a");
    expect(room.state.phase).toBe("reveal");
    // b and a tie with 2 votes each -> tie shares the title
    expect(room.state.result?.winnerIds.sort()).toEqual(["a", "b"]);
    expect(room.state.points).toEqual({ a: 150, b: 150, c: 100, d: 100 });
  });
  it("handles a clear majority", () => {
    const { room } = setup();
    vote(room, "a", "b");
    vote(room, "c", "b");
    vote(room, "d", "a");
    room.advance(CONFIG.votingMs);
    expect(room.state.points).toEqual({ a: 100, b: 50, c: 100 });
    const view = hostView(room);
    if (view.phase !== "reveal") throw new Error("expected reveal");
    expect(view.results[0]).toMatchObject({ playerId: "b", votes: 2, isWinner: true, gained: 50 });
    expect(view.winnerIds).toEqual(["b"]);
  });
  it("scores nobody when nobody voted", () => {
    const { room } = setup();
    room.advance(CONFIG.votingMs);
    const view = hostView(room);
    if (view.phase !== "reveal") throw new Error("expected reveal");
    expect(view.nobodyVoted).toBe(true);
    expect(view.winnerIds).toEqual([]);
    expect(room.state.points).toEqual({});
  });
  it("tells each player how they did in the reveal", () => {
    const { room } = setup();
    vote(room, "a", "b");
    vote(room, "c", "b");
    vote(room, "d", "a");
    room.advance(CONFIG.votingMs);
    const pa = playerView(room, "a");
    const pd = playerView(room, "d");
    if (pa.phase !== "reveal" || pd.phase !== "reveal") throw new Error("expected reveal");
    expect(pa).toMatchObject({ votedWithMajority: true, gained: 100, iWasElected: false });
    expect(pd).toMatchObject({ votedWithMajority: false, gained: 0 });
    const pb = playerView(room, "b");
    if (pb.phase !== "reveal") throw new Error("expected reveal");
    expect(pb).toMatchObject({ iWasElected: true, gained: 50 });
  });
});

describe("secrecy", () => {
  it("host view during voting only shows who voted", () => {
    const { room } = setup();
    vote(room, "a", "b");
    const view = hostView(room);
    expect(view.phase).toBe("voting");
    if (view.phase !== "voting") return;
    expect(view.voters).toEqual([
      { playerId: "a", voted: true },
      { playerId: "b", voted: false },
      { playerId: "c", voted: false },
      { playerId: "d", voted: false },
    ]);
    expect(Object.keys(view)).not.toContain("votes");
    expect(JSON.stringify(view)).not.toContain("targetId");
  });
  it("player view only shows the player's own vote", () => {
    const { room } = setup();
    vote(room, "a", "c");
    vote(room, "b", "d");
    const a = playerView(room, "a");
    const b = playerView(room, "b");
    const c = playerView(room, "c");
    if (a.phase !== "voting" || b.phase !== "voting" || c.phase !== "voting") throw new Error();
    expect(a.myVote).toBe("c");
    expect(b.myVote).toBe("d");
    expect(c.myVote).toBeNull();
    expect(a.options).toEqual(["a", "b", "c", "d"]);
  });
  it("views are JSON and carry durations, not timestamps", () => {
    const { room } = setup();
    room.advance(5000);
    const view = hostView(room);
    expect(view).toMatchObject({
      remainingMs: CONFIG.votingMs - 5000,
      durationMs: CONFIG.votingMs,
    });
    expect(JSON.parse(JSON.stringify(view))).toEqual(view);
  });
});

describe("leaving", () => {
  it("removes the leaver's vote and votes targeting them", () => {
    const { room, players } = setup();
    vote(room, "a", "b");
    vote(room, "b", "c");
    vote(room, "c", "b");
    const b = byId(players, "b");
    room.setPlayers(players.filter((p) => p.id !== "b"));
    game.onPlayerLeave(room, b, "left");
    expect(room.state.votes).toEqual({});
    expect(room.state.phase).toBe("voting");
  });
  it("can finish voting when the leaver was the only one missing", () => {
    const { room, players } = setup();
    vote(room, "a", "b");
    vote(room, "b", "c");
    vote(room, "c", "b");
    const d = byId(players, "d");
    room.setPlayers(players.filter((p) => p.id !== "d"));
    game.onPlayerLeave(room, d, "left");
    // a's and c's votes for b survive; d is gone
    expect(room.state.phase).toBe("reveal");
    expect(room.state.points).toEqual({ a: 100, c: 100, b: 50 });
  });
  it("ends the game early with current scores when fewer than 2 remain", () => {
    const { room, players } = setup(3);
    vote(room, "a", "b");
    vote(room, "c", "b");
    room.advance(CONFIG.votingMs);
    const a = byId(players, "a");
    const b = byId(players, "b");
    const c = byId(players, "c");
    room.setPlayers([a, b]);
    game.onPlayerLeave(room, c, "left");
    expect(room.endedWith).toBeNull();
    room.setPlayers([a]);
    game.onPlayerLeave(room, b, "left");
    expect(room.endedWith).toEqual({ a: 100 });
  });
});

describe("final", () => {
  it("shows ranking and titles", () => {
    const { room } = setup();
    for (let r = 0; r < CONFIG.rounds; r++) {
      vote(room, "a", "b");
      vote(room, "c", "b");
      room.advance(CONFIG.votingMs + CONFIG.revealMs);
    }
    const view = hostView(room);
    if (view.phase !== "final") throw new Error("expected final");
    expect(view.ranking.map((e) => e.rank)).toEqual([1, 1, 3, 4]);
    expect(view.titles.find((t) => t.id === "most-elected")?.playerIds).toEqual(["b"]);
    expect(view.titles.find((t) => t.id === "in-sync")?.playerIds).toEqual(["a", "c"]);
    const pb = playerView(room, "b");
    if (pb.phase !== "final") throw new Error("expected final");
    expect(pb.titles.map((t) => t.id)).toEqual(["most-elected"]);
  });
});

describe("determinism", () => {
  it("same seed and inputs give the same result", () => {
    const run = (): State => {
      const { room } = setup(4, 42);
      vote(room, "a", "b");
      room.advance(CONFIG.votingMs);
      return structuredClone({ ...room.state, cancelTimer: null });
    };
    expect(run()).toEqual(run());
  });
});
