import type { ErrorCode, HostSnapshot, PlayerSnapshot } from "@party-games/protocol";

export type ConnectionStatus =
  "idle" | "connecting" | "connected" | "reconnecting" | "closed" | "error";

/** Why a session ended for good. `no_session` = nothing to restore / could not restore. */
export type ClosedReason = "kicked" | "room_closing" | "lost" | "no_session" | "left" | "replaced";

export interface SessionError {
  /** Increments on every error so UIs can re-show the same message. */
  key: number;
  code: ErrorCode | null;
  message: string;
}

export interface LastEvent {
  key: number;
  event: unknown;
}

export interface SessionState<S extends HostSnapshot | PlayerSnapshot> {
  status: ConnectionStatus;
  snapshot: S | null;
  error: SessionError | null;
  lastEvent: LastEvent | null;
  closedReason: ClosedReason | null;
}

export type SessionAction<S extends HostSnapshot | PlayerSnapshot> =
  | { type: "connecting" }
  | { type: "connected" }
  | { type: "reconnecting" }
  | { type: "snapshot"; snapshot: S }
  | { type: "event"; event: unknown }
  | { type: "error"; code: ErrorCode | null; message: string }
  | { type: "clear_error" }
  | { type: "closed"; reason: ClosedReason };

export function initialSessionState<S extends HostSnapshot | PlayerSnapshot>(): SessionState<S> {
  return { status: "idle", snapshot: null, error: null, lastEvent: null, closedReason: null };
}

export function sessionReducer<S extends HostSnapshot | PlayerSnapshot>(
  state: SessionState<S>,
  action: SessionAction<S>,
): SessionState<S> {
  switch (action.type) {
    case "connecting":
      return { ...state, status: "connecting", closedReason: null };
    case "connected":
      return { ...state, status: "connected", closedReason: null };
    case "reconnecting":
      return state.status === "closed" ? state : { ...state, status: "reconnecting" };
    case "snapshot": {
      // The match ended: drop its last event, or the next game would replay it (sound) on opening.
      const left = state.snapshot?.phase === "playing" && action.snapshot.phase !== "playing";
      return { ...state, snapshot: action.snapshot, lastEvent: left ? null : state.lastEvent };
    }
    case "event":
      return { ...state, lastEvent: { key: (state.lastEvent?.key ?? 0) + 1, event: action.event } };
    case "error":
      return {
        ...state,
        error: { key: (state.error?.key ?? 0) + 1, code: action.code, message: action.message },
      };
    case "clear_error":
      return { ...state, error: null };
    case "closed":
      return { ...state, status: "closed", closedReason: action.reason };
  }
}

/** Delay (ms) before reconnection attempt number `attempt` (0-based), capped at 5 s. */
export function backoffDelay(attempt: number): number {
  return Math.min(5000, Math.round(500 * Math.pow(1.6, attempt)));
}
