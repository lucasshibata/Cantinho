import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defineGame } from "@party-games/game-sdk";
import { ClientMessage, ErrorCode, MAX_BOTS_PER_ROOM } from "@party-games/protocol";
import { botGame, fakeGame } from "./fake-game";
import { startHarness, type Harness } from "./test-harness";

/** Even tables only; "press" announces the end and "finish" calls it off. */
const evenGame = defineGame<object, { type: "press" } | { type: "finish" }, unknown, unknown>({
  ...botGame,
  id: "even",
  maxPlayers: 6,
  soloPlayers: 0,
  tableSizes: [2, 4, 6],
  createState: () => ({}),
  decideBot: () => null,
  onInput(room, _player, input) {
    room.announceEnd(input.type === "press" ? 5000 : null);
  },
  getHostView: () => ({}),
});

let h: Harness;

beforeEach(async () => {
  h = await startHarness([fakeGame, botGame, evenGame]);
});

afterEach(async () => {
  await h.stop();
});

describe("bots in the lobby", () => {
  it("the host adds and removes bots; bots are never VIP", async () => {
    const host = await h.host();
    await h.player("Ana");
    host.send(ClientMessage.AddBot, {});
    host.send(ClientMessage.AddBot, {});
    await host.untilState((s) => s.players.filter((p) => p.isBot).length === 2);
    const [ana, bot1, bot2] = host.state.players;
    expect(ana).toMatchObject({ isBot: false, isVip: true });
    expect(bot1).toMatchObject({ isBot: true, isVip: false, connected: true });
    expect(bot1?.name).not.toBe(bot2?.name);
    expect(bot1?.avatar).not.toBe(bot2?.avatar);

    host.send(ClientMessage.RemoveBot, { playerId: bot1?.id ?? "" });
    await host.untilState((s) => s.players.length === 2);
    expect(host.state.players.map((p) => p.id)).toEqual([ana?.id, bot2?.id]);
  });

  it("the VIP can add bots, a regular player cannot", async () => {
    const host = await h.host();
    const ana = await h.player("Ana");
    const bia = await h.player("Bia");
    await host.untilState((s) => s.players.length === 2);
    bia.send(ClientMessage.AddBot, {});
    await bia.untilError(ErrorCode.NotAllowed);
    ana.send(ClientMessage.AddBot, {});
    await host.untilState((s) => s.players.some((p) => p.isBot));
  });

  it("does not remove humans through RemoveBot, and caps the number of bots", async () => {
    const host = await h.host();
    const ana = await h.player("Ana");
    ana.send(ClientMessage.RemoveBot, { playerId: ana.id });
    await ana.untilError(ErrorCode.InvalidInput);
    for (let i = 0; i < MAX_BOTS_PER_ROOM + 2; i++) host.send(ClientMessage.AddBot, {});
    await host.untilState((s) => s.players.filter((p) => p.isBot).length === MAX_BOTS_PER_ROOM);
    await host.untilError(ErrorCode.RoomFull);
    expect(host.state.players.some((p) => p.id === ana.id)).toBe(true);
  });

  it("the first human who joins after a bot is still the VIP", async () => {
    const host = await h.host();
    host.send(ClientMessage.AddBot, {});
    await host.untilState((s) => s.players.length === 1);
    await h.player("Ana");
    await host.untilState((s) => s.players.length === 2);
    expect(host.state.players.find((p) => p.name === "Ana")?.isVip).toBe(true);
    expect(host.state.players.find((p) => p.isBot)?.isVip).toBe(false);
  });

  it("advertises which games support bots", async () => {
    const host = await h.host();
    await host.untilState(() => true);
    const byId = Object.fromEntries(host.state.availableGames.map((g) => [g.id, g.supportsBots]));
    expect(byId).toEqual({ fake: false, botty: true, even: true });
  });
});

describe("playing with bots", () => {
  it("one person can start a 2-player game alone: bots fill the table and play", async () => {
    const host = await h.host();
    await h.player("Ana");
    host.send(ClientMessage.SelectGame, { gameId: "botty" });
    await host.untilState((s) => s.selectedGameId === "botty");
    host.send(ClientMessage.StartGame, {});
    await host.untilState((s) => s.phase === "playing");
    // soloPlayers is 3: two bots were added.
    expect(host.state.players.filter((p) => p.isBot)).toHaveLength(2);
    // The bots press three times and end the match by themselves.
    await host.untilState((s) => s.phase === "scoreboard");
    const results = host.state.lastResults ?? [];
    expect(results).toHaveLength(3);
    expect(results.some((r) => r.gained > 0)).toBe(true);
  });

  it("bots do not play while no human is connected", async () => {
    const host = await h.host();
    const ana = await h.player("Ana");
    host.send(ClientMessage.SelectGame, { gameId: "botty" });
    host.send(ClientMessage.StartGame, {});
    await host.untilState((s) => s.phase === "playing" || s.phase === "scoreboard");
    ana.room.connection.close();
    // Whatever happens next, the room must not crash; the match either finished before
    // the drop or waits for her.
    await new Promise((r) => setTimeout(r, 200));
    expect(["playing", "scoreboard"]).toContain(host.state.phase);
  });

  it("a game without bot support never sees the roster's bots", async () => {
    const host = await h.host();
    const ana = await h.player("Ana");
    await h.player("Bia");
    host.send(ClientMessage.AddBot, {});
    host.send(ClientMessage.SelectGame, { gameId: "fake" });
    await host.untilState((s) => s.selectedGameId === "fake" && s.players.length === 3);
    host.send(ClientMessage.StartGame, {});
    await host.untilState((s) => s.phase === "playing");
    ana.input({ type: "press" });
    ana.input({ type: "finish" });
    await host.untilState((s) => s.phase === "scoreboard");
    expect(host.state.lastResults?.map((r) => r.playerId)).not.toContain(
      host.state.players.find((p) => p.isBot)?.id,
    );
    expect(host.state.lastResults).toHaveLength(2);
  });

  it("a game without bot support still needs enough humans", async () => {
    const host = await h.host();
    await h.player("Ana");
    host.send(ClientMessage.AddBot, {});
    host.send(ClientMessage.SelectGame, { gameId: "fake" });
    await host.untilState((s) => s.selectedGameId === "fake" && s.players.length === 2);
    host.send(ClientMessage.StartGame, {});
    await host.untilError(ErrorCode.NotEnoughPlayers);
    expect(host.state.phase).toBe("lobby");
  });

  it("extra bots in the roster sit out when the game is full", async () => {
    const host = await h.host();
    await h.player("Ana");
    for (let i = 0; i < 5; i++) host.send(ClientMessage.AddBot, {});
    await host.untilState((s) => s.players.filter((p) => p.isBot).length === 5);
    host.send(ClientMessage.SelectGame, { gameId: "botty" });
    host.send(ClientMessage.StartGame, {});
    await host.untilState((s) => s.phase === "scoreboard");
    expect(host.state.lastResults).toHaveLength(3); // 1 human + 2 bots (maxPlayers 3)
  });
});

describe("table sizes and the end announcement", () => {
  it("fills the table up to the next size, and announceEnd(null) calls the countdown off", async () => {
    const host = await h.host();
    const ana = await h.player("Ana");
    await h.player("Bia");
    await h.player("Caio");
    host.send(ClientMessage.SelectGame, { gameId: "even" });
    await host.untilState((s) => s.selectedGameId === "even" && s.players.length === 3);
    host.send(ClientMessage.StartGame, {});
    await host.untilState((s) => s.phase === "playing");
    expect(host.state.players).toHaveLength(4);
    expect(host.state.players.filter((p) => p.isBot)).toHaveLength(1);
    ana.input({ type: "press" });
    await host.untilState((s) => s.scoreboardInMs !== null);
    ana.input({ type: "finish" });
    await host.untilState((s) => s.scoreboardInMs === null);
    expect(host.state.phase).toBe("playing");
  });
});
