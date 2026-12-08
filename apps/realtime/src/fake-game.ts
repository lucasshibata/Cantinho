import { defineGame } from "@party-games/game-sdk";

interface FakeState {
  presses: Record<string, number>;
  log: string[];
}

type FakeInput = { type: "press" } | { type: "finish" } | { type: "boom" } | { type: "later" };

/** Minimal game for tests. `finish` ends the match with presses as points. */
export const fakeGame = defineGame<FakeState, FakeInput, unknown, unknown>({
  id: "fake",
  name: "Jogo falso",
  description: "Para testes",
  minPlayers: 2,
  maxPlayers: 4,
  createState: (players) => ({
    presses: Object.fromEntries(players.map((p) => [p.id, 0])),
    log: [],
  }),
  parseInput(input) {
    if (typeof input !== "object" || input === null) return null;
    const type = (input as { type?: unknown }).type;
    return type === "press" || type === "finish" || type === "boom" || type === "later"
      ? ({ type } as FakeInput)
      : null;
  },
  onStart(room) {
    room.state.log.push("start");
  },
  onPlayerJoin(room, player) {
    room.state.log.push(`join:${player.id}:${player.connected}`);
  },
  onPlayerLeave(room, player) {
    room.state.log.push(`leave:${player.id}:${player.connected}`);
  },
  onInput(room, player, input) {
    if (input.type === "press")
      room.state.presses[player.id] = (room.state.presses[player.id] ?? 0) + 1;
    if (input.type === "finish") room.endGame(room.state.presses);
    if (input.type === "boom") throw new Error("boom");
    if (input.type === "later") {
      room.schedule(20, () => {
        room.state.log.push("later");
        room.emit({ kind: "later" });
      });
    }
  },
  getHostView: (room) => ({ presses: room.state.presses, log: room.state.log }),
  getPlayerView: (room, player) => ({
    mine: room.state.presses[player.id] ?? 0,
    spectator: !room.getPlayer(player.id),
  }),
});

/** A real-time game that ends itself on the third tick. */
export const tickGame = defineGame<{ ticks: number }, null, unknown, unknown>({
  id: "ticker",
  name: "Ticker",
  description: "Tempo real",
  minPlayers: 1,
  maxPlayers: 4,
  createState: () => ({ ticks: 0 }),
  parseInput: () => null,
  onStart: () => undefined,
  onPlayerJoin: () => undefined,
  onPlayerLeave: () => undefined,
  onInput: () => undefined,
  tickRate: 50,
  tick(room) {
    room.state.ticks++;
    if (room.state.ticks === 3) room.endGame({});
  },
  getHostView: (room) => ({ ticks: room.state.ticks }),
  getPlayerView: () => ({}),
});
