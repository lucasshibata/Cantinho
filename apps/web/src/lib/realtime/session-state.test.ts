import type { HostSnapshot } from "@party-games/protocol";
import { describe, expect, it } from "vitest";
import { backoffDelay, initialSessionState, sessionReducer } from "./session-state";

const snapshot: HostSnapshot = {
  code: "ABCD",
  phase: "lobby",
  hostConnected: true,
  players: [],
  availableGames: [],
  selectedGameId: null,
  lastResults: null,
  scoreboardInMs: null,
  tutorial: null,
  game: null,
};

describe("sessionReducer", () => {
  it("tracks status transitions", () => {
    let s = initialSessionState<HostSnapshot>();
    s = sessionReducer(s, { type: "connecting" });
    expect(s.status).toBe("connecting");
    s = sessionReducer(s, { type: "connected" });
    s = sessionReducer(s, { type: "snapshot", snapshot });
    s = sessionReducer(s, { type: "reconnecting" });
    expect(s.status).toBe("reconnecting");
    expect(s.snapshot).toBe(snapshot);
    s = sessionReducer(s, { type: "connected" });
    expect(s.status).toBe("connected");
  });

  it("does not leave the closed state when a late drop arrives", () => {
    let s = initialSessionState<HostSnapshot>();
    s = sessionReducer(s, { type: "closed", reason: "kicked" });
    s = sessionReducer(s, { type: "reconnecting" });
    expect(s.status).toBe("closed");
    expect(s.closedReason).toBe("kicked");
  });

  it("gives every event and error a fresh key", () => {
    let s = initialSessionState<HostSnapshot>();
    s = sessionReducer(s, { type: "event", event: "a" });
    s = sessionReducer(s, { type: "event", event: "a" });
    expect(s.lastEvent?.key).toBe(2);
    s = sessionReducer(s, { type: "error", code: "room_full", message: "x" });
    s = sessionReducer(s, { type: "error", code: "room_full", message: "x" });
    expect(s.error?.key).toBe(2);
    s = sessionReducer(s, { type: "clear_error" });
    expect(s.error).toBeNull();
  });
});

describe("last event of a match", () => {
  it("is dropped when the match ends, not during it nor when it starts", () => {
    const playing: HostSnapshot = { ...snapshot, phase: "playing" };
    let s = initialSessionState<HostSnapshot>();
    s = sessionReducer(s, { type: "snapshot", snapshot });
    s = sessionReducer(s, { type: "event", event: "first" });
    s = sessionReducer(s, { type: "snapshot", snapshot: playing });
    s = sessionReducer(s, { type: "snapshot", snapshot: playing });
    expect(s.lastEvent?.event).toBe("first");
    s = sessionReducer(s, { type: "snapshot", snapshot: { ...snapshot, phase: "scoreboard" } });
    expect(s.lastEvent).toBeNull();
  });
});

describe("backoffDelay", () => {
  it("grows and is capped", () => {
    expect(backoffDelay(0)).toBe(500);
    expect(backoffDelay(1)).toBeGreaterThan(backoffDelay(0));
    expect(backoffDelay(20)).toBe(5000);
  });
});

describe("replaced session", () => {
  it("closes with the replaced reason and ignores a late drop", () => {
    let s = sessionReducer(initialSessionState(), { type: "connected" });
    s = sessionReducer(s, { type: "closed", reason: "replaced" });
    s = sessionReducer(s, { type: "reconnecting" });
    expect(s.status).toBe("closed");
    expect(s.closedReason).toBe("replaced");
  });
});
