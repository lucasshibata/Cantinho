import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  AVATARS,
  ClientMessage,
  ErrorCode,
  MAX_PLAYERS_PER_ROOM,
  ROOM_NAME,
  isValidRoomCode,
} from "@party-games/protocol";
import { fakeGame } from "./fake-game";
import { startHarness, type Harness } from "./test-harness";

let h: Harness;

beforeEach(async () => {
  h = await startHarness([fakeGame]);
});

afterEach(async () => {
  await h.stop();
});

async function rejection(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return "";
}

async function startedMatch() {
  const host = await h.host();
  const ana = await h.player("Ana");
  const bia = await h.player("Bia");
  host.send(ClientMessage.SelectGame, { gameId: "fake" });
  await host.untilState((s) => s.selectedGameId === "fake");
  host.send(ClientMessage.StartGame, {});
  await host.untilState((s) => s.phase === "playing");
  return { host, ana, bia };
}

describe("room creation and joining", () => {
  it("creates a room with a 6-letter code and sends the host snapshot", async () => {
    const host = await h.host();
    expect(isValidRoomCode(host.room.roomId)).toBe(true);
    await host.untilState(() => true);
    expect(host.state).toMatchObject({
      code: host.room.roomId,
      phase: "lobby",
      hostConnected: true,
      players: [],
      selectedGameId: null,
    });
    expect(host.state.availableGames).toEqual([
      {
        id: "fake",
        name: "Jogo falso",
        description: "Para testes",
        minPlayers: 2,
        maxPlayers: 4,
        category: "classic",
        supportsBots: false,
      },
    ]);
  });

  it("adds players with unique colors, avatars and a single VIP", async () => {
    const host = await h.host();
    const ana = await h.player("Ana", { avatar: AVATARS[4] });
    await h.player("Bia", { avatar: AVATARS[4] });
    await host.untilState((s) => s.players.length === 2);
    const [first, second] = host.state.players;
    expect(first).toMatchObject({ name: "Ana", avatar: AVATARS[4], isVip: true, connected: true });
    expect(second?.isVip).toBe(false);
    expect(second?.avatar).not.toBe(AVATARS[4]);
    expect(second?.color).not.toBe(first?.color);
    await ana.untilState((s) => s.players.length === 2);
    expect(ana.state).toHaveProperty("you", ana.id);
    expect(first?.id).toBe(ana.id);
  });

  it("rejects duplicate (case-insensitive) and invalid names", async () => {
    await h.host();
    await h.player("Ana");
    expect(await rejection(h.player("ana"))).toBe(ErrorCode.NameTaken);
    expect(await rejection(h.player("   "))).toBe(ErrorCode.InvalidName);
  });

  it("rejects the 13th player with room_full", async () => {
    await h.host();
    for (let i = 0; i < MAX_PLAYERS_PER_ROOM; i++) await h.player(`P${i}`);
    expect(await rejection(h.player("Extra"))).toBe(ErrorCode.RoomFull);
  });

  it("does not let anyone else become host or create rooms as a player", async () => {
    const host = await h.host();
    const second = await rejection(h.sdk.joinById(host.room.roomId, { role: "host" }));
    expect(second).toBe(ErrorCode.NotAllowed);
    const asPlayer = await rejection(h.sdk.create(ROOM_NAME, { role: "player", name: "X" }));
    expect(asPlayer).toBe(ErrorCode.NotAllowed);
  });

  it("answers /rooms/:code with whether the room exists", async () => {
    const host = await h.host();
    const base = h.url.replace("ws", "http");
    const real = await (await fetch(`${base}/rooms/${host.room.roomId}`)).json();
    expect(real).toEqual({ exists: true });
    const fake = await (await fetch(`${base}/rooms/ZZZZ`)).json();
    expect(fake).toEqual({ exists: false });
  });

  it("answers /health", async () => {
    const response = await fetch(`${h.url.replace("ws", "http")}/health`);
    expect(await response.json()).toEqual({ ok: true });
    expect(response.headers.get("access-control-allow-origin")).toBeTruthy();
  });
});

describe("permissions and validation", () => {
  it("only host or VIP can select and start", async () => {
    const host = await h.host();
    await h.player("Ana");
    const bia = await h.player("Bia");
    bia.send(ClientMessage.SelectGame, { gameId: "fake" });
    await bia.untilError(ErrorCode.NotAllowed);
    bia.send(ClientMessage.StartGame, {});
    await bia.until(() => bia.errors.length === 2);
    host.send(ClientMessage.SelectGame, { gameId: "nope" });
    await host.untilError(ErrorCode.UnknownGame);
    host.send(ClientMessage.StartGame, {});
    await host.untilError(ErrorCode.UnknownGame);
  });

  it("lets the VIP start; refuses when players are insufficient", async () => {
    const host = await h.host();
    const ana = await h.player("Ana");
    ana.send(ClientMessage.SelectGame, { gameId: "fake" });
    await host.untilState((s) => s.selectedGameId === "fake");
    ana.send(ClientMessage.StartGame, {});
    await ana.untilError(ErrorCode.NotEnoughPlayers);
    await h.player("Bia");
    ana.send(ClientMessage.StartGame, {});
    await host.untilState((s) => s.phase === "playing");
  });

  it("rejects malformed payloads", async () => {
    const host = await h.host();
    host.room.send(ClientMessage.SelectGame, { gameId: 42 });
    await host.untilError(ErrorCode.InvalidMessage);
    host.room.send("totally_unknown", {});
    await host.until(() => host.errors.length === 2);
    host.room.send(ClientMessage.KickPlayer, null);
    await host.until(() => host.errors.length === 3);
  });

  it("answers pings", async () => {
    const host = await h.host();
    const pong = new Promise<{ sentAt: number }>((resolve) => host.room.onMessage("pong", resolve));
    host.send(ClientMessage.Ping, { sentAt: 123 });
    expect((await pong).sentAt).toBe(123);
  });

  it("updates profile in lobby only, keeping names unique", async () => {
    const host = await h.host();
    const ana = await h.player("Ana");
    await h.player("Bia");
    ana.send(ClientMessage.UpdateProfile, { name: "Bia" });
    await ana.untilError(ErrorCode.NameTaken);
    ana.send(ClientMessage.UpdateProfile, { name: "Ana Maria", avatar: AVATARS[9] });
    await host.untilState((s) => s.players[0]?.name === "Ana Maria");
    expect(host.state.players[0]?.avatar).toBe(AVATARS[9]);
  });
});

describe("game cycle", () => {
  it("goes lobby -> playing -> scoreboard -> lobby and keeps accumulated scores", async () => {
    const { host, ana, bia } = await startedMatch();
    await ana.untilState((s) => s.game?.id === "fake");

    ana.input({ type: "press" });
    ana.input({ type: "press" });
    bia.input({ type: "press" });
    await host.untilState(
      (s) => (s.game?.view as { presses: Record<string, number> })?.presses[ana.id] === 2,
    );
    await ana.untilState((s) => (s.game?.view as { mine: number })?.mine === 2);

    ana.input({ type: "finish" });
    await host.untilState((s) => s.phase === "scoreboard");
    expect(host.state.game).toBeNull();
    expect(host.state.lastResults).toEqual([
      { playerId: ana.id, gained: 100, total: 100, rank: 1 },
      { playerId: bia.id, gained: 60, total: 60, rank: 2 },
    ]);
    expect(host.state.players.map((p) => p.score)).toEqual([100, 60]);

    host.send(ClientMessage.ReturnToLobby, {});
    await host.untilState((s) => s.phase === "lobby");
    expect(host.state.lastResults).toBeNull();
    expect(host.state.players.map((p) => p.score)).toEqual([100, 60]);

    // Second game accumulates on top of the first.
    host.send(ClientMessage.StartGame, {});
    await host.untilState((s) => s.phase === "playing");
    bia.input({ type: "press" });
    bia.input({ type: "finish" });
    await host.untilState((s) => s.phase === "scoreboard");
    expect(host.state.players.map((p) => p.score)).toEqual([100, 160]);
    expect(host.state.lastResults?.map((r) => r.rank)).toEqual([1, 2]);
  });

  it("plays again straight from the scoreboard, keeping the accumulated scores", async () => {
    const { host, ana, bia } = await startedMatch();
    ana.input({ type: "press" });
    ana.input({ type: "finish" });
    await host.untilState((s) => s.phase === "scoreboard");
    expect(host.state.players.map((p) => p.score)).toEqual([100, 0]);

    // "Jogar de novo" on the TV.
    host.send(ClientMessage.StartGame, {});
    await host.untilState((s) => s.phase === "playing" && s.game?.id === "fake");
    expect(host.state.lastResults).toBeNull();
    bia.input({ type: "press" });
    bia.input({ type: "finish" });
    await host.untilState((s) => s.phase === "scoreboard");
    expect(host.state.players.map((p) => p.score)).toEqual([100, 100]);

    // "Jogar de novo" on the VIP's phone works too.
    ana.send(ClientMessage.StartGame, {});
    await host.untilState((s) => s.phase === "playing");
  });

  it("validates game inputs and phase", async () => {
    const host = await h.host();
    const ana = await h.player("Ana");
    ana.input({ type: "press" });
    await ana.untilError(ErrorCode.WrongPhase);
    await h.player("Bia");
    host.send(ClientMessage.SelectGame, { gameId: "fake" });
    await host.untilState((s) => s.selectedGameId === "fake");
    host.send(ClientMessage.StartGame, {});
    await host.untilState((s) => s.phase === "playing");
    ana.input({ type: "garbage" });
    await ana.untilError(ErrorCode.InvalidInput);
    host.input({ type: "press" });
    await host.untilError(ErrorCode.NotAllowed);
  });

  it("forwards TV inputs to games that take them; players and the lobby are refused", async () => {
    const host = await h.host();
    const ana = await h.player("Ana");
    host.send(ClientMessage.HostGameInput, { input: { type: "press" } });
    await host.untilError(ErrorCode.WrongPhase);
    await h.player("Bia");
    host.send(ClientMessage.SelectGame, { gameId: "fake" });
    await host.untilState((s) => s.selectedGameId === "fake");
    host.send(ClientMessage.StartGame, {});
    await host.untilState((s) => s.phase === "playing");

    host.send(ClientMessage.HostGameInput, { input: { type: "press" } });
    await host.untilState((s) =>
      ((s.game?.view as { log: string[] } | undefined)?.log ?? []).includes("host:press"),
    );
    host.send(ClientMessage.HostGameInput, { input: { type: "nope" } });
    await host.untilError(ErrorCode.InvalidInput);
    ana.send(ClientMessage.HostGameInput, { input: { type: "press" } });
    await ana.untilError(ErrorCode.NotAllowed);
  });

  it("treats mid-game joiners as spectators", async () => {
    const { host, ana } = await startedMatch();
    const late = await h.player("Caio");
    await late.untilState((s) => s.game?.id === "fake");
    expect((late.state.game?.view as { spectator: boolean }).spectator).toBe(true);
    late.input({ type: "press" });
    await late.untilError(ErrorCode.NotAllowed);
    expect(Object.keys((host.state.game?.view as { presses: object }).presses)).toHaveLength(2);
    ana.input({ type: "finish" });
    await host.untilState((s) => s.phase === "scoreboard");
    expect(host.state.lastResults).toHaveLength(3);
  });

  it("counts down to the scoreboard once the game announces its end", async () => {
    const { host, ana } = await startedMatch();
    expect(host.state.scoreboardInMs).toBeNull();
    ana.input({ type: "announce" });
    await host.untilState((s) => s.scoreboardInMs !== null);
    expect(host.state.scoreboardInMs).toBeGreaterThan(4000);
    expect(host.state.scoreboardInMs).toBeLessThanOrEqual(5000);
    await ana.untilState((s) => s.scoreboardInMs !== null);
    ana.input({ type: "finish" });
    await host.untilState((s) => s.phase === "scoreboard");
    expect(host.state.scoreboardInMs).toBeNull();
  });

  it("delivers scheduled callbacks and game events", async () => {
    const { host, ana } = await startedMatch();
    ana.input({ type: "later" });
    await host.until(() => host.events.length === 1);
    expect(host.events[0]).toEqual({ kind: "later" });
  });

  it("aborts to lobby without scoring on return_to_lobby, and when the game crashes", async () => {
    const { host, ana, bia } = await startedMatch();
    ana.input({ type: "press" });
    host.send(ClientMessage.ReturnToLobby, {});
    await host.untilState((s) => s.phase === "lobby");
    expect(host.state.players.map((p) => p.score)).toEqual([0, 0]);

    host.send(ClientMessage.StartGame, {});
    await host.untilState((s) => s.phase === "playing");
    bia.input({ type: "boom" });
    await host.untilState((s) => s.phase === "lobby" && s.game === null);
    await bia.until(() => bia.errors.length > 0);
  });
});

describe("reconnection, leaving and kicking", () => {
  it("keeps player identity and score across a dropped connection", async () => {
    const { host, ana, bia } = await startedMatch();
    ana.input({ type: "press" });
    ana.input({ type: "finish" });
    await host.untilState((s) => s.phase === "scoreboard");

    const id = ana.id;
    const token = ana.room.reconnectionToken;
    const sessionId = ana.room.sessionId;
    ana.room.reconnection.maxRetries = 0;
    await ana.room.leave(false);
    await host.untilState((s) => s.players.find((p) => p.id === id)?.connected === false);
    expect(host.state.players.find((p) => p.id === id)?.score).toBe(100);

    const back = await h.sdk.reconnect(token);
    ana.bind(back);
    expect(back.sessionId).toBe(sessionId);
    await host.untilState((s) => s.players.find((p) => p.id === id)?.connected === true);
    await ana.untilState((s) => s.phase === "scoreboard");
    expect(ana.state).toMatchObject({ you: id });
    expect(ana.state.players.find((p) => p.id === id)?.score).toBe(100);
    expect(bia.state.players).toHaveLength(2);
  });

  it("lets a dropped player come back by name, resuming the same seat", async () => {
    const host = await h.host();
    const ana = await h.player("Ana");
    const oldId = ana.id;
    ana.room.reconnection.maxRetries = 0;
    await ana.room.leave(false);
    await host.untilState((s) => s.players.find((p) => p.id === oldId)?.connected === false);

    const again = await h.player("ana");
    await host.untilState((s) => s.players.length === 1 && s.players[0]?.connected === true);
    expect(host.state.players[0]).toMatchObject({ id: oldId, isVip: true });
    expect(again.id).toBe(oldId);
  });

  it("informs the running game about drops and reconnections", async () => {
    const { host, ana } = await startedMatch();
    const token = ana.room.reconnectionToken;
    ana.room.reconnection.maxRetries = 0;
    await ana.room.leave(false);
    await host.untilState((s) =>
      (s.game?.view as { log: string[] }).log.includes(`leave:${ana.id}:false`),
    );
    ana.bind(await h.sdk.reconnect(token));
    await host.untilState((s) =>
      (s.game?.view as { log: string[] }).log.includes(`join:${ana.id}:true`),
    );
  });

  it("removes a player who leaves for good and passes the VIP crown", async () => {
    const host = await h.host();
    const ana = await h.player("Ana");
    const bia = await h.player("Bia");
    await host.untilState((s) => s.players.length === 2);
    await ana.room.leave(true);
    await host.untilState((s) => s.players.length === 1);
    expect(host.state.players[0]).toMatchObject({ id: bia.id, isVip: true });
  });

  it("the VIP passes the role to another player, who then drives the room", async () => {
    const host = await h.host();
    const ana = await h.player("Ana");
    const bia = await h.player("Bia");
    await host.untilState((s) => s.players.length === 2);
    const vips = () => host.state.players.filter((p) => p.isVip).map((p) => p.id);

    bia.send(ClientMessage.TransferVip, { playerId: bia.id });
    await bia.untilError(ErrorCode.NotAllowed);
    ana.send(ClientMessage.TransferVip, { playerId: "nobody" });
    await ana.untilError(ErrorCode.InvalidInput);
    expect(vips()).toEqual([ana.id]);

    ana.send(ClientMessage.TransferVip, { playerId: bia.id });
    await host.untilState((s) => s.players.some((p) => p.id === bia.id && p.isVip));
    expect(vips()).toEqual([bia.id]);
    ana.send(ClientMessage.SelectGame, { gameId: "fake" });
    await ana.untilError(ErrorCode.NotAllowed);
    bia.send(ClientMessage.SelectGame, { gameId: "fake" });
    await host.untilState((s) => s.selectedGameId === "fake");
  });

  it("the VIP role never goes to a bot", async () => {
    const host = await h.host();
    const ana = await h.player("Ana");
    host.send(ClientMessage.AddBot, {});
    await host.untilState((s) => s.players.length === 2);
    const bot = host.state.players.find((p) => p.isBot);
    ana.send(ClientMessage.TransferVip, { playerId: bot?.id ?? "" });
    await ana.untilError(ErrorCode.InvalidInput);
    expect(host.state.players.find((p) => p.isVip)?.id).toBe(ana.id);
  });

  it("kicks a player: notifies them and removes them for good", async () => {
    const { host, ana, bia } = await startedMatch();
    bia.send(ClientMessage.KickPlayer, { playerId: ana.id });
    await bia.untilError(ErrorCode.NotAllowed);
    host.send(ClientMessage.KickPlayer, { playerId: ana.id });
    await ana.until(() => ana.kicked);
    await host.untilState((s) => s.players.length === 1);
    expect(host.state.players[0]?.id).toBe(bia.id);
    expect((host.state.game?.view as { log: string[] }).log).toContain(`leave:${ana.id}:false`);
  });

  it("closes the room when the host leaves for good", async () => {
    const host = await h.host();
    const ana = await h.player("Ana");
    await host.room.leave(true);
    await ana.until(() => ana.closing === "host_timeout");
    expect(
      await rejection(h.sdk.joinById(host.room.roomId, { role: "player", name: "Bia" })),
    ).not.toBe("");
  });
});

describe("stable identity and seat resume", () => {
  const KEY = "k".repeat(32);

  it("uses ids independent of the connection", async () => {
    await h.host();
    const ana = await h.player("Ana");
    expect(ana.id).toMatch(/^p-\d+$/);
    expect(ana.id).not.toBe(ana.room.sessionId);
  });

  it("resumes a participant: game gets onPlayerJoin, not leave(left)", async () => {
    const host = await h.host();
    const ana = await h.player("Ana", { playerKey: KEY });
    const bia = await h.player("Bia");
    host.send(ClientMessage.SelectGame, { gameId: "fake" });
    await host.untilState((s) => s.selectedGameId === "fake");
    host.send(ClientMessage.StartGame, {});
    await host.untilState((s) => s.phase === "playing");
    const id = ana.id;
    ana.input({ type: "press" });
    ana.room.reconnection.maxRetries = 0;
    await ana.room.leave(false);
    await host.untilState((s) => s.players.find((p) => p.id === id)?.connected === false);

    const back = await h.player("Ana outra vez", { playerKey: KEY });
    expect(back.id).toBe(id);
    await back.untilState((s) => s.players.find((p) => p.id === id)?.connected === true);
    expect(back.state.isParticipant).toBe(true);
    expect((back.state.game?.view as { mine: number }).mine).toBe(1);
    const log = (host.state.game?.view as { log: string[] }).log;
    expect(log).toContain(`join:${id}:true`);
    expect(log.filter((l) => l.startsWith("leave:") && l.endsWith(":false"))).toEqual([
      `leave:${id}:false`,
    ]);
    expect(bia.state.players.map((p) => p.name)).toEqual(["Ana", "Bia"]);
  });

  it("resumes while the old socket is still attached, ignoring its later leave", async () => {
    const host = await h.host();
    const ana = await h.player("Ana", { playerKey: KEY });
    await h.player("Bia");
    const id = ana.id;
    const back = await h.player("Ana", { playerKey: KEY });
    expect(back.id).toBe(id);
    await ana.until(() => ana.room.connection.isOpen === false, 3000).catch(() => undefined);
    await new Promise((r) => setTimeout(r, 100));
    await host.untilState((s) => s.players.length === 2);
    expect(host.state.players.find((p) => p.id === id)).toMatchObject({
      connected: true,
      isVip: true,
    });
    back.input({ type: "press" });
    await back.until(() => back.errors.length === 0);
  });

  it("tells a still-attached old connection that its session was replaced", async () => {
    const host = await h.host();
    const ana = await h.player("Ana", { playerKey: KEY });
    await h.player("Bia");
    await h.player("Ana", { playerKey: KEY });
    await ana.until(() => ana.replaced);
    expect(ana.replaced).toBe(true);
    expect(host.replaced).toBe(false);
  });

  it("refuses the name of a connected player without the key", async () => {
    await h.host();
    await h.player("Ana", { playerKey: KEY });
    expect(await rejection(h.player("ana"))).toBe(ErrorCode.NameTaken);
    expect(await rejection(h.player("Ana", { playerKey: "z".repeat(32) }))).toBe(
      ErrorCode.NameTaken,
    );
  });

  it("never exposes the key in snapshots", async () => {
    const host = await h.host();
    const ana = await h.player("Ana", { playerKey: KEY });
    await host.untilState((s) => s.players.length === 1);
    expect(JSON.stringify(host.states)).not.toContain(KEY);
    expect(JSON.stringify(ana.states)).not.toContain(KEY);
  });

  it("kicks by stable id and the key no longer resumes", async () => {
    const host = await h.host();
    const ana = await h.player("Ana", { playerKey: KEY });
    await h.player("Bia");
    host.send(ClientMessage.KickPlayer, { playerId: ana.id });
    await ana.until(() => ana.kicked);
    await host.untilState((s) => s.players.length === 1);
    const again = await h.player("Ana", { playerKey: KEY });
    expect(again.id).not.toBe(ana.id);
    await host.untilState((s) => s.players.length === 2);
  });
});

