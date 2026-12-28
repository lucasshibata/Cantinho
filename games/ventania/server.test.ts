/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import { ABSENT_GRACE_MS } from "@party-games/game-sdk";
import {
  createTestRoom,
  makeBot,
  makePlayer,
  simulateWithBots,
} from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import * as config from "./constants";
import { bestPlacement } from "./network";
import game from "./server";
import type { TurnSeconds } from "./types";

const ROLL_MS = 15_000;
const TRIBUTE_MS = 30_000;

/** At the options screen, with a limit of 90 s chosen (null = the default, no limit). */
function start(turnSeconds: TurnSeconds = 90) {
  const players = [makePlayer("a"), makePlayer("b"), makePlayer("c")];
  const room = createTestRoom(game, players, { seed: 3 });
  game.onStart(room);
  if (turnSeconds !== null)
    game.onInput(room, players[0]!, { type: "set_time", turnSeconds, reqId: "time" });
  return { room, players };
}
type Room = ReturnType<typeof start>["room"];
const open = (room: Room) =>
  game.onInput(room, room.getPlayer("a")!, { type: "start", reqId: "go" });
const drop = (room: Room, ...ids: string[]) => {
  room.setPlayers(room.players.map((p) => (ids.includes(p.id) ? { ...p, connected: false } : p)));
  for (const id of ids) game.onPlayerLeave(room, room.getPlayer(id)!, "disconnected");
};
const back = (room: Room, id: string) => {
  room.setPlayers(room.players.map((p) => (p.id === id ? { ...p, connected: true } : p)));
  game.onPlayerJoin(room, room.getPlayer(id)!);
};

/** Every seat places where a bot would. */
function placeAll(room: Room) {
  for (let i = 0; room.state.phase === "placement"; i++) {
    const id = room.state.placementQueue[0]!;
    const spot = bestPlacement(room.state, id)!;
    game.onInput(room, room.getPlayer(id)!, { type: "place", ...spot, reqId: `place-${i}` });
  }
}

describe("server", () => {
  it("runs the clocks and follows the phases", () => {
    const { room } = start();
    room.advance(60 * 60_000);
    expect(room.state.phase).toBe("setup");
    open(room);
    expect(room.state.phase).toBe("placement");
    room.advance(60 * 60_000);
    expect(room.state.phase).toBe("placement");
    placeAll(room);
    expect(room.state.phase).toBe("roll");
    room.advance(ROLL_MS);
    expect(room.state.phase).toBe("dice");
  });

  it("without a limit, waits for the active player for as long as it takes", () => {
    const { room } = start(null);
    open(room);
    placeAll(room);
    const id = room.state.activeId!;
    room.advance(60 * 60_000);
    expect(room.state).toMatchObject({ phase: "roll", activeId: id });
    drop(room, id);
    room.advance(ABSENT_GRACE_MS + config.DICE_MS);
    expect(room.state.phase).not.toBe("roll");
  });

  it("another person may start when the VIP is gone", () => {
    const { room, players } = start();
    drop(room, "a");
    expect(game.getHostView(room).leaderId).toBe("b");
    game.onInput(room, players[1]!, { type: "start", reqId: "go-b" });
    expect(room.state.phase).toBe("placement");
  });

  it("stops the clocks while no human is connected and resumes them", () => {
    const { room } = start();
    open(room);
    placeAll(room);
    const id = room.state.activeId!;
    const others = ["a", "b", "c"].filter((o) => o !== id);
    room.advance(ROLL_MS + 1_000);
    expect(room.state.phase).toBe("dice");
    drop(room, id, ...others);
    expect(game.getHostView(room)).toMatchObject({ paused: true, remainingMs: null });
    room.advance(60 * 60_000);
    expect(room.state.phase).toBe("dice");
    back(room, id);
    expect(game.getHostView(room).remainingMs).toBe(config.DICE_MS - 1_000);
    room.advance(config.DICE_MS - 1_000);
    expect(room.state.phase).not.toBe("dice");
  });

  it("waits the common grace period for who drops on their turn, then moves on fast", () => {
    const { room } = start();
    open(room);
    placeAll(room);
    room.advance(ROLL_MS + config.DICE_MS);
    while (room.state.phase !== "turn") room.advance(TRIBUTE_MS);
    const id = room.state.activeId!;
    const hand = { ...room.state.hands[id]! };
    drop(room, id);
    expect(game.getHostView(room)).toMatchObject({
      remainingMs: ABSENT_GRACE_MS,
      absent: { playerId: id, inMs: ABSENT_GRACE_MS },
    });
    room.advance(ABSENT_GRACE_MS);
    expect(room.state.activeId).not.toBe(id);
    expect(room.state.hands[id]).toEqual(hand);
    expect(game.getHostView(room).absent).toBeNull();
  });

  it("gives the clock back to who returns in time", () => {
    const { room } = start();
    open(room);
    const id = room.state.placementQueue[0]!;
    drop(room, id);
    room.advance(5_000);
    back(room, id);
    expect(game.getHostView(room)).toMatchObject({
      remainingMs: null,
      absent: null,
    });
  });

  it("places for who dropped on their placement, after the grace period, and only then", () => {
    const { room } = start();
    open(room);
    const [first, second] = room.state.placementQueue as [string, string];
    drop(room, first);
    room.advance(ABSENT_GRACE_MS);
    expect(room.state.bases).toMatchObject([{ playerId: first }]);
    expect(room.state.placementQueue[0]).toBe(second);
    room.advance(10 * 60_000);
    expect(room.state.bases).toHaveLength(1);
    expect(game.getHostView(room)).toMatchObject({ remainingMs: null, placementRound: 1 });
  });

  it("gives each phone only its own private view, and none to a spectator", () => {
    const { room, players } = start();
    expect(game.getPlayerView(room, players[0]!).mine).not.toBeNull();
    expect(game.getPlayerView(room, makePlayer("z")).mine).toBeNull();
    expect(game.getHostView(room)).not.toHaveProperty("mine");
  });

  it("ends when the humans leave for good", () => {
    const players = [makePlayer("a"), makeBot("x"), makeBot("y")];
    const room = createTestRoom(game, players);
    game.onStart(room);
    room.setPlayers(players.slice(1));
    game.onPlayerLeave(room, players[0]!, "left");
    expect(room.endedWith).not.toBeNull();
  });

  it("announces the scoreboard and adds the winner bonus", () => {
    const { room } = start();
    open(room);
    placeAll(room);
    room.advance(180 * 60_000);
    expect(room.state.phase).toBe("final");
    expect(room.announcedEndMs).toBe(config.FINAL_MS);
    const winner = room.state.ranking![0]!;
    expect(room.endedWith![winner.playerId]).toBe(winner.prestige + config.WINNER_BONUS);
  });

  it("finishes bot matches of 3 to 6 seats without a refused input", { timeout: 60_000 }, () => {
    for (let seats = 3; seats <= 6; seats++) {
      const bots = Array.from({ length: seats }, (_, i) => makeBot(`b${i}`));
      const room = createTestRoom(game, bots, { seed: seats });
      let refused = 0;
      let last = 0;
      simulateWithBots(game, room, {
        maxMs: 180 * 60_000,
        onStep: () => {
          for (const notice of Object.values(room.state.notices)) {
            // A bot's offer being turned down and a theft are normal "bad" notices.
            if (notice.id > last && notice.tone === "bad" && !/recusou|roubou/.test(notice.message))
              refused += 1;
          }
          last = room.state.nextId;
        },
      });
      expect(room.endedWith).not.toBeNull();
      expect(refused).toBe(0);
    }
  });
});
