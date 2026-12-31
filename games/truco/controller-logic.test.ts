import { describe, expect, it } from "vitest";
import {
  BUZZ_TRUCO,
  BUZZ_TURN,
  PLAY_DRAG_PX,
  actionPanel,
  buzzFor,
  handResultText,
  isPlayDrag,
  isTap,
  nextRaise,
  suggestChoices,
  teamLabel,
} from "./controller-logic";
import type { PlayerView } from "./types";

const view = (change: Partial<PlayerView>): PlayerView =>
  ({
    phase: "playing",
    options: { variant: "paulista", turnMs: null },
    matches: 0,
    hand: 1,
    turnSeq: 1,
    paused: false,
    spectator: false,
    myTeam: 0,
    pending: null,
    result: null,
    canAnswer: false,
    canSuggest: false,
    canPlay: false,
    raise: null,
    handSlots: [],
    ...change,
  }) as PlayerView;

const pending = (raise: "truco" | "doze", byTeam: 0 | 1) => ({ raise, value: 3, byId: "p-2", byTeam, responderId: "p-1" });

describe("card gesture", () => {
  it("plays only when dragged far enough and mostly upwards", () => {
    expect(isPlayDrag(0, -PLAY_DRAG_PX)).toBe(true);
    expect(isPlayDrag(0, -PLAY_DRAG_PX + 1)).toBe(false);
    expect(isPlayDrag(200, -80)).toBe(false);
    expect(isPlayDrag(0, 120)).toBe(false);
  });

  it("tells a tap from a peek and from a drag", () => {
    expect(isTap(2, -2, 120)).toBe(true);
    expect(isTap(0, 0, 900)).toBe(false);
    expect(isTap(0, -40, 120)).toBe(false);
  });
});

describe("action panel", () => {
  it("picks by what the server allows", () => {
    expect(actionPanel(view({ canPlay: true }))).toBe("turn");
    expect(actionPanel(view({ canAnswer: true, pending: pending("truco", 1) }))).toBe("answer");
    expect(actionPanel(view({ phase: "decision", canAnswer: true }))).toBe("decide");
    expect(actionPanel(view({ canSuggest: true }))).toBe("suggest");
    expect(actionPanel(view({}))).toBe("none");
    expect(actionPanel(view({ canPlay: true, paused: true }))).toBe("none");
    expect(actionPanel(view({ canPlay: true, spectator: true }))).toBe("none");
  });

  it("offers raising as a suggestion only when there is a next raise", () => {
    expect(suggestChoices(view({ pending: pending("truco", 1) }))).toContain("raise");
    expect(suggestChoices(view({ pending: pending("doze", 1) }))).not.toContain("raise");
    expect(suggestChoices(view({ phase: "decision" }))).toEqual(["accept", "run"]);
    expect(nextRaise("mineiro", "truco")).toBe("seis");
    expect(nextRaise("mineiro", "doze")).toBeNull();
  });
});

describe("vibration", () => {
  it("stays quiet on the first view and never repeats", () => {
    const first = buzzFor(null, view({ canPlay: true }));
    expect(first.pattern).toBeNull();
    expect(buzzFor(first.memory, view({ canPlay: true })).pattern).toBeNull();
    const next = buzzFor(first.memory, view({ canPlay: true, turnSeq: 2 }));
    expect(next.pattern).toBe(BUZZ_TURN);
    const away = buzzFor(next.memory, view({ turnSeq: 2 }));
    expect(buzzFor(away.memory, view({ canPlay: true, turnSeq: 2 })).pattern).toBeNull();
  });

  it("buzzes differently when truco is asked to my team", () => {
    const idle = buzzFor(null, view({})).memory;
    expect(buzzFor(idle, view({ pending: pending("truco", 1) })).pattern).toBe(BUZZ_TRUCO);
    expect(buzzFor(idle, view({ pending: pending("truco", 0) })).pattern).toBeNull();
  });
});

describe("texts", () => {
  it("names the teams from my side", () => {
    expect(teamLabel(1, 1)).toBe("Nós");
    expect(teamLabel(0, 1)).toBe("Eles");
    expect(teamLabel(1, null)).toBe("Time B");
  });

  it("tells who ran", () => {
    const result = { hand: 1, reason: "run" as const, winnerTeam: 1 as const, points: 1 };
    expect(handResultText(view({ result }))).toEqual({ title: "Eles levaram +1", detail: "Nós corremos." });
  });
});
