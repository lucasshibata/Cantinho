import { defineGame } from "@party-games/game-sdk";

interface FakeState {
  presses: Record<string, number>;
  log: string[];
}

type FakeInput =
  | { type: "press" }
  | { type: "finish" }
  | { type: "boom" }
  | { type: "later" }
  | { type: "quiet" }
  | { type: "announce" };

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
    return type === "press" ||
      type === "finish" ||
      type === "boom" ||
      type === "later" ||
      type === "quiet" ||
      type === "announce"
      ? ({ type } as FakeInput)
      : null;
  },
  isQuietInput: (input) => input.type === "quiet",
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
    if (input.type === "announce") room.announceEnd(5000);
    if (input.type === "later") {
      room.schedule(20, () => {
        room.state.log.push("later");
        room.emit({ kind: "later" });
      });
    }
  },
  onHostInput(room, input) {
    room.state.log.push(`host:${input.type}`);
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

/** The fake game with a tutorial before the match. */
export const taughtGame = defineGame<FakeState, FakeInput, unknown, unknown>({
  ...fakeGame,
  id: "taught",
  hasTutorial: true,
});

interface BotState {
  presses: Record<string, number>;
}

/** A game that accepts bots: each bot presses three times (100 ms apart) and then ends the match. */
export const botGame = defineGame<
  BotState,
  { type: "press" } | { type: "finish" },
  unknown,
  unknown
>({
  id: "botty",
  name: "Jogo com bots",
  description: "Para testes de bots",
  minPlayers: 2,
  maxPlayers: 3,
  soloPlayers: 3,
  botTickMs: 20,
  createState: (players) => ({ presses: Object.fromEntries(players.map((p) => [p.id, 0])) }),
  parseInput(input) {
    const type = (input as { type?: unknown } | null)?.type;
    return type === "press" || type === "finish" ? { type } : null;
  },
  decideBot(room, bot) {
    const presses = room.state.presses[bot.id] ?? 0;
    if (presses < 3) return { key: `press:${presses}`, delayMs: 100, input: { type: "press" } };
    return { key: "finish", delayMs: 100, input: { type: "finish" } };
  },
  onStart: () => undefined,
  onPlayerJoin: () => undefined,
  onPlayerLeave: () => undefined,
  onInput(room, player, input) {
    if (input.type === "press")
      room.state.presses[player.id] = (room.state.presses[player.id] ?? 0) + 1;
    else room.endGame(room.state.presses);
  },
  getHostView: (room) => ({ presses: room.state.presses }),
  getPlayerView: () => ({}),
});

/** Takes late players (up to 3) and watches the TV connection. Logs what it is told. */
export const lateGame = defineGame<{ log: string[] }, { type: "press" }, unknown, unknown>({
  id: "late",
  name: "Entra no meio",
  description: "Para testes de entrada no meio",
  minPlayers: 1,
  maxPlayers: 3,
  acceptsLatePlayers: true,
  createState: () => ({ log: [] }),
  parseInput: (input) =>
    (input as { type?: unknown } | null)?.type === "press" ? { type: "press" } : null,
  onStart: () => undefined,
  onPlayerJoin(room, player) {
    room.state.log.push(`join:${player.id}`);
  },
  onPlayerLeave: () => undefined,
  onInput(room, player) {
    room.state.log.push(`press:${player.id}`);
  },
  onHostConnection(room, connected) {
    room.state.log.push(`tv:${connected}`);
  },
  getHostView: (room) => ({ log: room.state.log, players: room.players.map((p) => p.id) }),
  getPlayerView: () => ({}),
});
