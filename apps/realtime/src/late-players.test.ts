import { ClientMessage, ErrorCode } from "@party-games/protocol";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fakeGame, lateGame } from "./fake-game";
import { startHarness, type Harness, type TestClient } from "./test-harness";

let h: Harness;

beforeEach(async () => {
  h = await startHarness([fakeGame, lateGame]);
});

afterEach(async () => {
  await h.stop();
});

interface LateView {
  log: string[];
  players: string[];
}

type Host = Awaited<ReturnType<Harness["host"]>>;

const view = (host: Host): LateView => host.state.game?.view as LateView;

async function start(host: Host, gameId: string): Promise<void> {
  host.send(ClientMessage.SelectGame, { gameId });
  await host.untilState((s) => s.selectedGameId === gameId);
  host.send(ClientMessage.StartGame, {});
  await host.untilState((s) => s.phase === "playing");
}

/** Drops without a consented leave and returns the reconnection token. */
async function drop(host: Host, client: TestClient): Promise<string> {
  const id = client.id;
  const token = client.room.reconnectionToken;
  client.room.reconnection.maxRetries = 0;
  await client.room.leave(false);
  await host.untilState((s) => s.players.find((p) => p.id === id)?.connected === false);
  return token;
}

describe("late players", () => {
  it("seats a late joiner right away, up to maxPlayers", async () => {
    const host = await h.host();
    await h.player("Ana");
    await start(host, "late");
    const bia = await h.player("Bia");
    await host.untilState((s) => view(host).players.length === 2 && s.players.length === 2);
    expect(bia.states[0]?.isParticipant).toBe(true);
    expect(view(host).log).toEqual([`join:${bia.id}`]);
    bia.input({ type: "press" });
    await host.untilState(() => view(host).log.includes(`press:${bia.id}`));

    await h.player("Caio");
    const extra = await h.player("Duda");
    expect(extra.state.isParticipant).toBe(false);
    extra.input({ type: "press" });
    await extra.untilError(ErrorCode.NotAllowed);
  });

  it("keeps late joiners as spectators in games without the option", async () => {
    const host = await h.host();
    await h.player("Ana");
    await h.player("Bia");
    await start(host, "fake");
    const late = await h.player("Caio");
    expect(late.state.isParticipant).toBe(false);
  });

  it("does not add anyone outside a running game", async () => {
    const host = await h.host();
    const ana = await h.player("Ana");
    expect(ana.state.isParticipant).toBe(false);
    await host.untilState((s) => s.players.length === 1);
    expect(host.state.game).toBeNull();
  });

  it.each(["token", "name"] as const)(
    "seats a non-participant who comes back by %s",
    async (how) => {
      const host = await h.host();
      await h.player("Ana");
      const bia = await h.player("Bia");
      const id = bia.id;
      const token = await drop(host, bia); // dropped in the lobby: not part of the match
      await start(host, "late");
      expect(view(host).players).toHaveLength(1);
      if (how === "token") bia.bind(await h.sdk.reconnect(token));
      else await h.player("Bia");
      await host.untilState(() => view(host).players.includes(id));
      expect(view(host).log).toEqual([`join:${id}`]);
    },
  );

  it("does not seat a returning non-participant in games without the option", async () => {
    const host = await h.host();
    await h.player("Ana");
    await h.player("Bia");
    const caio = await h.player("Caio");
    const token = await drop(host, caio);
    await start(host, "fake");
    caio.bind(await h.sdk.reconnect(token));
    await caio.untilState((s) => s.phase === "playing");
    expect(caio.state.isParticipant).toBe(false);
  });
});

describe("TV connection", () => {
  it("tells the running game when the TV drops and comes back", async () => {
    const host = await h.host();
    const ana = await h.player("Ana");
    await start(host, "late");
    const token = host.room.reconnectionToken;
    host.room.reconnection.maxRetries = 0;
    await host.room.leave(false);
    await ana.untilState((s) => !s.hostConnected);
    host.bind(await h.sdk.reconnect(token));
    await host.untilState((s) => s.hostConnected && view(host).log.includes("tv:true"));
    expect(view(host).log).toEqual(["tv:false", "tv:true"]);
  });
});
