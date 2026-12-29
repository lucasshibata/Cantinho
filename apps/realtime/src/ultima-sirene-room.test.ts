/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import ultimaSirene from "@party-games/game-ultima-sirene/server";
import { ClientMessage } from "@party-games/protocol";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startHarness, type Harness } from "./test-harness";

let h: Harness;

beforeEach(async () => {
  h = await startHarness([ultimaSirene]);
});

afterEach(async () => {
  await h.stop();
});

interface View {
  phase: string;
  survivors: { playerId: string; place: string; energy: number }[];
  remainingMs: number | null;
  actions?: { doors: { door: string; what: string; to: string }[] } | null;
}

type Client = Awaited<ReturnType<Harness["host"]>> | Awaited<ReturnType<Harness["player"]>>;

const view = (client: Client): View => client.state.game?.view as View;

async function until(client: Client, check: (v: View) => boolean): Promise<void> {
  await client.until(
    () => client.states.length > 0 && !!client.state.game && check(view(client)),
    10_000,
  );
}

describe("ultima-sirene in a real room", () => {
  it("starts, moves and gives a phone that reconnects mid-phase the same view", async () => {
    const host = await h.host();
    const players = [await h.player("Ana"), await h.player("Bia")];
    host.send(ClientMessage.SelectGame, { gameId: "ultima-sirene" });
    await host.untilState((s) => s.selectedGameId === "ultima-sirene");
    host.send(ClientMessage.StartGame, {});
    const [vip, other] = [players[0]!, players[1]!];
    await until(vip, (v) => v.phase === "setup");
    vip.input({ type: "character", character: "dara" });
    vip.input({ type: "start" });
    await until(other, (v) => v.phase === "survivors" && !!v.actions);

    const door = view(other).actions!.doors.find((d) => d.what === "open")!;
    other.input({ type: "open", door: door.door });
    await until(other, (v) => v.actions!.doors.some((d) => d.door === door.door && d.what === "close"));
    other.input({ type: "move", to: door.to });
    const mine = (v: View) => v.survivors.find((s) => s.playerId === other.id);
    await until(host, (v) => mine(v)?.place === door.to);
    expect(mine(view(host))?.energy).toBe(2);

    await until(other, (v) => mine(v)?.place === door.to);
    const before = view(other);
    const id = other.id;
    const token = other.room.reconnectionToken;
    other.room.reconnection.maxRetries = 0;
    await other.room.leave(false);
    await host.untilState((s) => s.players.find((p) => p.id === id)?.connected === false);
    other.states = [];
    other.bind(await h.sdk.reconnect(token));
    await until(other, (v) => v.phase === "survivors");
    expect(other.id).toBe(id);
    expect({ ...view(other), remainingMs: 0 }).toEqual({ ...before, remainingMs: 0 });

    for (const snapshot of host.states) {
      if (snapshot.game) {
        expect(snapshot.game.view).not.toHaveProperty("actions");
        expect(snapshot.game.view).not.toHaveProperty("pending");
      }
    }
    expect(host.errors).toEqual([]);
  }, 30_000);
});
