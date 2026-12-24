import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ClientMessage, ErrorCode, TUTORIAL_START_DELAY_MS } from "@party-games/protocol";
import { botGame, taughtGame } from "./fake-game";
import { startHarness, type Harness } from "./test-harness";

let h: Harness;
const START_TIMEOUT = TUTORIAL_START_DELAY_MS + 2000;

beforeEach(async () => {
  h = await startHarness([taughtGame, { ...botGame, hasTutorial: true }]);
});

afterEach(async () => {
  await h.stop();
});

async function inTutorial(gameId = "taught", names = ["Ana", "Bia"]) {
  const host = await h.host();
  const phones = [];
  for (const name of names) phones.push(await h.player(name));
  host.send(ClientMessage.SelectGame, { gameId });
  await host.untilState((s) => s.selectedGameId === gameId);
  host.send(ClientMessage.StartGame, {});
  await host.untilState((s) => s.phase === "tutorial");
  const [ana, bia] = phones;
  if (!ana) throw new Error("no player");
  return { host, ana, bia: bia ?? ana };
}

describe("tutorial before the match", () => {
  it("waits for everybody and then opens the match by itself", async () => {
    const { host, ana, bia } = await inTutorial();
    expect(host.state.tutorial).toEqual({
      gameId: "taught",
      playerIds: [ana.id, bia.id],
      readyIds: [],
      startsInMs: null,
    });
    expect(host.state.game).toBeNull();
    ana.send(ClientMessage.TutorialReady, { ready: true });
    await host.untilState((s) => s.tutorial?.readyIds.length === 1);
    expect(host.state.tutorial?.startsInMs).toBeNull();
    bia.send(ClientMessage.TutorialReady, { ready: true });
    await host.untilState((s) => (s.tutorial?.startsInMs ?? null) !== null);
    await host.until(() => host.state.phase === "playing", START_TIMEOUT);
    expect(host.state.tutorial).toBeNull();
    expect(host.state.game?.id).toBe("taught");
  });

  it("calls off the start when someone is not ready anymore", async () => {
    const { host, ana, bia } = await inTutorial();
    ana.send(ClientMessage.TutorialReady, { ready: true });
    bia.send(ClientMessage.TutorialReady, { ready: true });
    await host.untilState((s) => (s.tutorial?.startsInMs ?? null) !== null);
    ana.send(ClientMessage.TutorialReady, { ready: false });
    await host.untilState((s) => s.tutorial?.startsInMs === null);
    await new Promise((resolve) => setTimeout(resolve, TUTORIAL_START_DELAY_MS + 200));
    expect(host.state.phase).toBe("tutorial");
  });

  it("only host or VIP skip it", async () => {
    const { host, ana, bia } = await inTutorial();
    bia.send(ClientMessage.SkipTutorial, {});
    await bia.untilError(ErrorCode.NotAllowed);
    // A second tap on "Começar!" must not skip the tutorial.
    host.send(ClientMessage.StartGame, {});
    await host.untilError(ErrorCode.WrongPhase);
    ana.send(ClientMessage.SkipTutorial, {});
    await host.untilState((s) => s.phase === "playing");
    host.send(ClientMessage.SkipTutorial, {});
    await host.until(() => host.errors.length === 2);
  });

  it("does not show again on 'Jogar de novo', but does from the lobby", async () => {
    const { host, ana } = await inTutorial();
    host.send(ClientMessage.SkipTutorial, {});
    await host.untilState((s) => s.phase === "playing");
    ana.input({ type: "finish" });
    await host.untilState((s) => s.phase === "scoreboard");
    host.send(ClientMessage.StartGame, {});
    await host.until(() => host.state.phase !== "scoreboard");
    expect(host.state.phase).toBe("playing");
    host.send(ClientMessage.ReturnToLobby, {});
    await host.untilState((s) => s.phase === "lobby");
    host.send(ClientMessage.StartGame, {});
    await host.until(() => host.state.phase !== "lobby");
    expect(host.state.phase).toBe("tutorial");
    host.send(ClientMessage.ReturnToLobby, {});
    await host.untilState((s) => s.phase === "lobby" && s.tutorial === null);
  });

  it("seats who enters meanwhile, up to the maximum", async () => {
    const { host } = await inTutorial();
    const caio = await h.player("Caio");
    await h.player("Duda");
    const extra = await h.player("Eva");
    await host.untilState((s) => s.players.length === 5);
    expect(host.state.tutorial?.playerIds).toHaveLength(4);
    extra.send(ClientMessage.TutorialReady, { ready: true });
    await extra.untilError(ErrorCode.NotAllowed);
    host.send(ClientMessage.SkipTutorial, {});
    await caio.untilState((s) => s.phase === "playing");
    expect(caio.state.isParticipant).toBe(true);
  });

  it("does not wait for a dropped phone, which keeps its seat", async () => {
    const { host, ana, bia } = await inTutorial();
    ana.send(ClientMessage.TutorialReady, { ready: true });
    bia.room.connection.close(4010);
    await host.untilState((s) => (s.tutorial?.startsInMs ?? null) !== null);
    host.send(ClientMessage.SkipTutorial, {});
    await host.untilState((s) => s.phase === "playing");
    const view = host.state.game?.view as { presses: Record<string, number> };
    expect(Object.keys(view.presses)).toHaveLength(2);
  });

  it("goes back to the lobby when the players left are not enough", async () => {
    const { host, bia } = await inTutorial();
    await bia.room.leave();
    await host.untilState((s) => s.tutorial?.playerIds.length === 1);
    host.send(ClientMessage.SkipTutorial, {});
    await host.untilState((s) => s.phase === "lobby");
    await host.untilError(ErrorCode.NotEnoughPlayers);
  });

  it("one person alone: bots only sit down when the match opens", async () => {
    const { host } = await inTutorial("botty", ["Ana"]);
    expect(host.state.players).toHaveLength(1);
    host.send(ClientMessage.SkipTutorial, {});
    await host.untilState((s) => s.phase === "playing");
    expect(host.state.players).toHaveLength(3);
  });
});
