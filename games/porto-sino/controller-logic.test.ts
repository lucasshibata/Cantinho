import { describe, expect, it } from "vitest";
import {
  attentionKey, claimSentence, groupActions, namer, statusText, toggleChoice, waitingText,
} from "./controller-logic";
import type { PlayerView, SeatInfo } from "./types";

const seat = (playerId: string, name: string, extra: Partial<SeatInfo> = {}): SeatInfo => ({
  playerId, name, coins: 2, hidden: 2, revealed: [], isTurn: false, eliminated: false,
  gone: false, away: false, reaction: null, place: null, wins: 0, ...extra,
});

const view = (extra: Partial<PlayerView> = {}): PlayerView => ({
  phase: "turn", options: { turnMs: 45_000, reactMs: 15_000 }, paused: null, match: 1,
  seats: [seat("a", "Ana"), seat("b", "Beto"), seat("c", "Caio")], turnId: "a", turnSeq: 3, deckCount: 9,
  action: null, window: null, reveal: null, loss: null, clock: null, winnerId: null,
  leaderId: "a", leaderName: "Ana", log: [], spectator: false, isLeader: false, hand: [], coins: 2,
  actions: [], mustCoup: false, react: null, mustLose: false, exchange: null, ...extra,
});

describe("controller logic", () => {
  it("groups general actions apart from claims", () => {
    const { general, claims } = groupActions([
      { kind: "odd_job", targetIds: null },
      { kind: "tax", targetIds: null },
      { kind: "coup", targetIds: ["b"] },
    ]);
    expect(general.map((a) => a.kind)).toEqual(["odd_job", "coup"]);
    expect(claims.map((a) => a.kind)).toEqual(["tax"]);
  });

  it("speaks to me as você", () => {
    const nameOf = namer(view().seats, "b");
    expect(claimSentence({ actorId: "a", kind: "coup", targetId: "b", block: null }, nameOf)).toBe("Ana dá um Golpe em você");
    expect(
      claimSentence({ actorId: "a", kind: "aid", targetId: null, block: { byId: "b", character: "treasurer" } }, nameOf),
    ).toBe("Você bloqueia dizendo ter o Tesoureiro");
  });

  it("tells whose turn it is", () => {
    expect(statusText(view(), "a")).toBe("Sua vez");
    expect(statusText(view(), "b")).toBe("Vez de Ana");
    expect(statusText(view({ paused: "leader" }), "a")).toBe("Jogo pausado");
    expect(statusText(view({ phase: "lose", loss: { playerId: "b", reason: "coup" } }), "a")).toBe("Beto escolhe a carta");
  });

  it("explains the wait", () => {
    const blocked = view({
      phase: "react",
      window: { seq: 4, stage: "block" },
      action: { actorId: "a", kind: "steal", targetId: "b", block: null },
    });
    expect(waitingText(blocked, "c").detail).toBe("Só Beto pode bloquear.");
    const passed = view({ seats: [seat("a", "Ana", { reaction: "passed" })] });
    expect(waitingText(passed, "a").detail).toBe("Você deixou passar.");
  });

  it("changes the attention key with every new wait", () => {
    expect(attentionKey(view())).toBeNull();
    const react = (seq: number) => view({ react: { seq, canChallenge: true, blockWith: [] } });
    expect(attentionKey(react(1))).not.toBe(attentionKey(react(2)));
    expect(attentionKey({ ...react(1), paused: "tv" })).toBeNull();
  });

  it("limits the cards chosen", () => {
    expect(toggleChoice(["x"], "y", 1)).toEqual(["y"]);
    expect(toggleChoice(["x", "y"], "z", 2)).toEqual(["x", "y"]);
    expect(toggleChoice(["x", "y"], "x", 2)).toEqual(["y"]);
  });
});
