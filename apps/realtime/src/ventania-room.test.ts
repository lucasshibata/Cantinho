/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import ventania from "@party-games/game-ventania/server";
import { ClientMessage } from "@party-games/protocol";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startHarness, type Harness } from "./test-harness";

let h: Harness;

beforeEach(async () => {
  h = await startHarness([ventania]);
});

afterEach(async () => {
  await h.stop();
});

interface View {
  phase: string;
  bases: unknown[];
  activeId: string | null;
  mine?: {
    ready: boolean;
    resources: unknown;
    placement: { cloudId: string; edgeIds: string[] }[] | null;
  } | null;
}

type Client = Awaited<ReturnType<Harness["host"]>> | Awaited<ReturnType<Harness["player"]>>;

const view = (client: Client): View => client.state.game?.view as View;

async function until(client: Client, check: (v: View) => boolean): Promise<void> {
  await client.until(
    () => client.states.length > 0 && !!client.state.game && check(view(client)),
    6000,
  );
}

describe("ventania in a real room", () => {
  it("plays the start, keeps a phone's state across a reconnection and hides it from the TV", async () => {
    const host = await h.host();
    const players = [await h.player("Ana"), await h.player("Bia"), await h.player("Caio")];
    host.send(ClientMessage.SelectGame, { gameId: "ventania" });
    await host.untilState((s) => s.selectedGameId === "ventania");
    host.send(ClientMessage.StartGame, {});
    for (const [i, p] of players.entries()) {
      await until(p, (v) => v.phase === "intro");
      p.input({ type: "ready", value: true, reqId: `ready-${i}` });
    }
    await until(host, (v) => v.phase === "placement");

    const onTurn = () => players.find((p) => p.id === view(host).activeId)!;
    const first = onTurn();
    await until(first, (v) => !!v.mine?.placement);
    const spot = view(first).mine!.placement![0]!;
    first.input({
      type: "place",
      cloudId: spot.cloudId,
      edgeId: spot.edgeIds[0],
      reqId: "place-1",
    });
    await until(host, (v) => v.bases.length === 1);
    await until(first, (v) => v.bases.length === 1);

    const before = view(first);
    const id = first.id;
    const token = first.room.reconnectionToken;
    first.room.reconnection.maxRetries = 0;
    await first.room.leave(false);
    await host.untilState((s) => s.players.find((p) => p.id === id)?.connected === false);
    first.states = [];
    first.bind(await h.sdk.reconnect(token));
    await until(first, (v) => v.phase === "placement");
    expect(first.id).toBe(id);
    expect(view(first).mine).toEqual(before.mine);
    expect(view(first).bases).toEqual(before.bases);

    for (const snapshot of host.states) {
      if (snapshot.game) expect(snapshot.game.view).not.toHaveProperty("mine");
    }
    expect(host.errors).toEqual([]);
  }, 20_000);
});
