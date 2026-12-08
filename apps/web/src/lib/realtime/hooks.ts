"use client";

import type { HostSnapshot, PlayerSnapshot } from "@party-games/protocol";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { getHostSession, getPlayerSession, type RoomSession } from "./session";
import {
  initialSessionState,
  type ClosedReason,
  type ConnectionStatus,
  type LastEvent,
  type SessionError,
  type SessionState,
} from "./session-state";

export interface RoomConnection<S extends HostSnapshot | PlayerSnapshot> {
  status: ConnectionStatus;
  snapshot: S | null;
  error: SessionError | null;
  lastEvent: LastEvent | null;
  closedReason: ClosedReason | null;
  send: RoomSession<S>["send"];
  session: RoomSession<S> | null;
}

const serverState = initialSessionState<never>();

function useSession<S extends HostSnapshot | PlayerSnapshot>(
  session: RoomSession<S> | null,
  autoRestore: boolean,
): RoomConnection<S> {
  const state = useSyncExternalStore<SessionState<S>>(
    session ? session.subscribe : noopSubscribe,
    session ? session.getState : () => serverState,
    () => serverState,
  );

  useEffect(() => {
    if (session && autoRestore) void session.restore();
  }, [session, autoRestore]);

  return {
    ...state,
    send: session ? session.send : () => false,
    session,
  };
}

function noopSubscribe(): () => void {
  return () => undefined;
}

/** Connection of the host screen to room `code` (restores from the stored token on load). */
export function useHostRoom(code: string): RoomConnection<HostSnapshot> {
  const session = useMemo(
    () => (typeof window === "undefined" ? null : getHostSession(code)),
    [code],
  );
  return useSession(session, true);
}

/**
 * Connection of a phone to room `code`. Restores from a stored token on load;
 * when there is none the status becomes `closed` with reason `no_session` and
 * the UI should show the join form (which calls `session.join`).
 */
export function usePlayerRoom(code: string): RoomConnection<PlayerSnapshot> {
  const session = useMemo(
    () => (typeof window === "undefined" ? null : getPlayerSession(code)),
    [code],
  );
  return useSession(session, true);
}
