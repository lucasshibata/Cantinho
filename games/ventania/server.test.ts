/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import {
  createTestRoom,
  makeBot,
  makePlayer,
  simulateWithBots,
} from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import * as config from "./constants";
import game from "./server";

function start() {
  const players = [makePlayer("a"), makePlayer("b"), makePlayer("c")];
  const room = createTestRoom(game, players, { seed: 3 });
  game.onStart(room);
  return { room, players };
}
type Room = ReturnType<typeof start>["room"];
const drop = (room: Room, ...ids: string[]) => {
  room.setPlayers(room.players.map((p) => (ids.includes(p.id) ? { ...p, connected: false } : p)));
  for (const id of ids) game.onPlayerLeave(room, room.getPlayer(id)!, "disconnected");
};
const back = (room: Room, id: string) => {
  room.setPlayers(room.players.map((p) => (p.id === id ? { ...p, connected: true } : p)));
  game.onPlayerJoin(room, room.getPlayer(id)!);
};

describe("server", () => {
  it("runs the clocks and follows the phases", () => {
    const { room } = start();
    expect(room.state.phase).toBe("intro");
    room.advance(config.INTRO_MS);
    expect(room.state.phase).toBe("placement");
    room.advance(config.PLACEMENT_MS * 6);
    expect(room.state.phase).toBe("wind");
  });

  it("stops the clocks while no human is connected and resumes them", () => {
    const { room } = start();
    room.advance(10_000);
    drop(room, "a", "b", "c");
    expect(game.getHostView(room)).toMatchObject({ paused: true, remainingMs: null });
    room.advance(10 * config.INTRO_MS);
    expect(room.state.phase).toBe("intro");
    back(room, "a");
    expect(game.getHostView(room).remainingMs).toBe(config.INTRO_MS - 10_000);
    room.advance(config.INTRO_MS - 10_000);
    expect(room.state.phase).toBe("placement");
  });

  it("shortens the turn of who drops during placement", () => {
    const { room } = start();
    room.advance(config.INTRO_MS);
    drop(room, room.state.placementQueue[0]!);
    expect(game.getHostView(room).remainingMs).toBe(config.PLACEMENT_ABSENT_MS);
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
    room.advance(60 * 60_000);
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
        maxMs: 90 * 60_000,
        onStep: () => {
          for (const notice of Object.values(room.state.notices)) {
            // A bot's offer being turned down is a normal "bad" notice.
            if (notice.id > last && notice.tone === "bad" && !notice.message.includes("recusou"))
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
