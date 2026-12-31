import {
  createTestRoom,
  makeBot,
  makePlayer,
  simulateWithBots,
} from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { DEAL_MS, FINAL_MS } from "./constants";
import server from "./server";
import { chipsInHand } from "./state";
import type { Input } from "./types";

const bots = (n: number) => Array.from({ length: n }, (_, i) => makeBot(`bot${i}`));
const human = () => makePlayer("h", { isVip: true });

type Room = ReturnType<
  typeof createTestRoom<Parameters<typeof server.getHostView>[0]["state"], Input, never, never>
>;

function setup(others: number) {
  const host = human();
  const room = createTestRoom(server, [host, ...bots(others)]);
  const send = (input: unknown, player = host) => {
    const parsed = server.parseInput(input);
    if (parsed) server.onInput(room, player, parsed);
  };
  return { room, send, host };
}

function conserved(room: Pick<Room, "state">): void {
  const { state } = room;
  const stacks = state.seats.reduce((sum, s) => sum + s.stack, 0);
  expect(stacks + chipsInHand(state)).toBe(state.totalBought - state.chipsOut);
}

describe("server with bots", () => {
  it.each(["cash", "tournament"] as const)(
    "plays a whole %s match",
    (mode) => {
      const { room, send } = setup(3);
      simulateWithBots(server, room, {
        maxMs: 3 * 3_600_000,
        onStep: () => {
          const { state } = room;
          conserved(room);
          if (state.phase === "setup") {
            send({ type: "set_config", config: { mode, levelMinutes: 3, startingStack: 500 } });
            send({ type: "start" });
          }
          if (state.turnId === "h") {
            const action = { type: state.currentBet > 0 ? "call" : "check" };
            send({ type: "act", seq: state.turnSeq, action });
            send({ type: "act", seq: state.turnSeq, action: { type: "fold" } });
          }
          if (mode === "cash" && state.handNo >= 25 && !state.ending) send({ type: "end" });
        },
      });
      expect(room.endedWith).not.toBeNull();
      expect(room.state.handNo).toBeGreaterThan(1);
      expect(Object.keys(room.endedWith ?? {})).toHaveLength(4);
      expect(Math.max(...Object.values(room.endedWith ?? {}))).toBeGreaterThan(0);
      // Bots only send what the rules accept.
      expect(
        room.events.filter(
          (e) =>
            (e as { type: string; playerId?: string }).type === "rejected" &&
            (e as { playerId: string }).playerId !== "h",
        ),
      ).toEqual([]);
      for (const event of room.events as { type: string }[]) {
        if (event.type !== "street") expect(JSON.stringify(event)).not.toContain('"cards"');
      }
    },
    30_000,
  );

  it("starts by itself when there are only bots", () => {
    const room = createTestRoom(server, bots(3));
    server.onStart(room);
    expect(room.state.phase).toBe("hand");
  });
});

describe("server timers", () => {
  function started() {
    const test = setup(2);
    server.onStart(test.room);
    test.send({ type: "start" });
    return test;
  }

  it("moves with the clock and stops while the TV is away", () => {
    const { room } = started();
    server.onHostConnection?.(room, false);
    room.advance(600_000);
    expect(room.state.turnId).toBeNull();
    expect(server.getHostView(room).paused).toBe("tv");
    server.onHostConnection?.(room, true);
    room.advance(DEAL_MS);
    expect(room.state.turnId).not.toBeNull();
    expect(server.getHostView(room).log.length).toBeGreaterThan(0);
  });

  it("announces the final screen and ends the game after it", () => {
    const { room, send } = started();
    send({ type: "end" });
    room.advance(600_000);
    expect(room.state.phase).toBe("final");
    expect(room.announcedEndMs).toBe(FINAL_MS);
    expect(room.endedWith).not.toBeNull();
  });

  it("answers a refused input only with the reason", () => {
    const { room, send } = started();
    send({ type: "show" });
    expect(room.events.at(-1)).toMatchObject({ type: "rejected", playerId: "h" });
    expect(server.getHostView(room).log.some((e) => e.event.type === "rejected")).toBe(false);
  });

  it("ends when no human is left", () => {
    const { room, host } = started();
    room.setPlayers(room.players.filter((p) => p.id !== host.id));
    server.onPlayerLeave(room, host, "left");
    expect(room.endedWith).not.toBeNull();
    expect(room.endedWith).not.toHaveProperty("h");
  });
});
