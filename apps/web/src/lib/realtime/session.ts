import { CloseCode, MatchMakeError, ServerError, type Room } from "@colyseus/sdk";
import {
  HOST_RECONNECT_TIMEOUT_S,
  PLAYER_RECONNECT_TIMEOUT_S,
  ROOM_NAME,
  ServerMessage,
  storageKeys,
  type Avatar,
  type ClientMessagePayloads,
  type ClientMessageType,
  type ClientRole,
  type HostCreateOptions,
  type HostSnapshot,
  type PlayerJoinOptions,
  type PlayerSnapshot,
  type ServerMessagePayloads,
} from "@party-games/protocol";
import { getClient } from "./client";
import { describeJoinError, isErrorCode } from "./errors";
import { sendMessage } from "./send";
import {
  backoffDelay,
  initialSessionState,
  sessionReducer,
  type ClosedReason,
  type SessionAction,
  type SessionState,
} from "./session-state";

type Snapshot = HostSnapshot | PlayerSnapshot;

function isSnapshot(value: unknown): value is Snapshot {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { code?: unknown }).code === "string" &&
    Array.isArray((value as { players?: unknown }).players)
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * One live connection to a room (as host or as player) plus its reconnection
 * policy. Lives at module level so it survives page navigation
 * (e.g. /host/nova -> /host/CODE reuses the room that was just created).
 */
export class RoomSession<S extends Snapshot> {
  private state: SessionState<S> = initialSessionState<S>();
  private readonly listeners = new Set<() => void>();
  private room: Room | null = null;
  private terminal = false;
  private started = false;
  private run = 0;
  private dropAt: number | null = null;

  constructor(
    readonly role: ClientRole,
    readonly code: string,
  ) {}

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getState = (): SessionState<S> => this.state;

  private dispatch(action: SessionAction<S>): void {
    this.state = sessionReducer(this.state, action);
    this.listeners.forEach((listener) => listener());
  }

  clearError(): void {
    this.dispatch({ type: "clear_error" });
  }

  /** Sends a protocol message; returns false when not connected. */
  send = <T extends ClientMessageType>(type: T, payload: ClientMessagePayloads[T]): boolean => {
    if (!this.room || this.state.status !== "connected") return false;
    sendMessage(this.room, type, payload);
    return true;
  };

  /** Starts restoring a stored session (idempotent). Resolves when the attempt ends. */
  async restore(): Promise<void> {
    if (this.started) return;
    this.started = true;
    const token = this.readToken();
    if (!token) {
      this.dispatch({ type: "closed", reason: "no_session" });
      return;
    }
    this.dispatch({ type: "connecting" });
    await this.reconnectLoop("restore");
  }

  /** After a lost connection: forget the dead seat and show the join form again. */
  retry(): void {
    this.terminal = false;
    this.started = false;
    this.room = null;
    this.run++;
    this.clearToken();
    this.dispatch({ type: "closed", reason: "no_session" });
  }

  /** Adopts a room obtained by create/join. */
  adopt(room: Room): void {
    this.started = true;
    this.terminal = false;
    this.run++;
    this.room = room;
    this.dropAt = null;
    this.saveToken(room);
    this.bind(room);
    this.dispatch({ type: "connected" });
  }

  /** Joins as a player (the code is this session's code). Throws a pt-BR Error on failure. */
  async join(name: string, avatar?: Avatar): Promise<void> {
    if (this.room) return;
    this.dispatch({ type: "connecting" });
    const options: PlayerJoinOptions = { role: "player", name, ...(avatar ? { avatar } : {}) };
    try {
      const room = await getClient().joinById(this.code, options);
      this.adopt(room);
    } catch (error) {
      this.dispatch({ type: "closed", reason: "no_session" });
      throw new Error(describeJoinError(error), { cause: error });
    }
  }

  /** Leaves on purpose and forgets the stored token. */
  async leave(): Promise<void> {
    this.finish("left");
  }

  /** Stops every retry, forgets the stored seat and leaves the room, without touching the UI. */
  dispose(): void {
    this.terminal = true;
    this.run++;
    this.clearToken();
    const room = this.room;
    this.room = null;
    if (room) room.leave(true).catch(() => undefined);
  }

  private finish(reason: ClosedReason): void {
    this.terminal = true;
    this.run++;
    this.clearToken();
    const room = this.room;
    this.room = null;
    if (room) room.leave(true).catch(() => undefined);
    this.dispatch({ type: "closed", reason });
  }

  private bind(room: Room): void {
    const isCurrent = () => this.room === room;

    room.onMessage(ServerMessage.State, (payload: unknown) => {
      if (isCurrent() && isSnapshot(payload))
        this.dispatch({ type: "snapshot", snapshot: payload as S });
    });
    room.onMessage(ServerMessage.Error, (payload: ServerMessagePayloads["error"]) => {
      if (!isCurrent()) return;
      const code = isErrorCode(payload.code) ? payload.code : null;
      this.dispatch({ type: "error", code, message: payload.message });
    });
    room.onMessage(ServerMessage.GameEvent, (payload: ServerMessagePayloads["game_event"]) => {
      if (isCurrent()) this.dispatch({ type: "event", event: payload.event });
    });
    room.onMessage(ServerMessage.Kicked, () => {
      if (isCurrent()) this.finish("kicked");
    });
    room.onMessage(ServerMessage.RoomClosing, () => {
      if (isCurrent()) this.finish("room_closing");
    });
    room.onMessage(ServerMessage.Pong, () => undefined);

    room.onDrop(() => {
      if (!isCurrent() || this.terminal) return;
      this.dropAt ??= Date.now();
      this.dispatch({ type: "reconnecting" });
    });
    room.onReconnect(() => {
      if (!isCurrent()) return;
      this.dropAt = null;
      this.saveToken(room);
      this.dispatch({ type: "connected" });
    });
    room.onLeave((code) => {
      if (!isCurrent() || this.terminal) return;
      this.room = null;
      if (code === CloseCode.CONSENTED) {
        this.finish("room_closing");
        return;
      }
      this.dropAt ??= Date.now();
      this.dispatch({ type: "reconnecting" });
      void this.reconnectLoop("drop");
    });
    room.onError(() => undefined);
  }

  /**
   * Retries `client.reconnect(token)` with backoff until the server-side seat
   * window (60 s player / 120 s host) ends.
   */
  private async reconnectLoop(mode: "restore" | "drop"): Promise<void> {
    const run = ++this.run;
    const windowMs =
      (this.role === "host" ? HOST_RECONNECT_TIMEOUT_S : PLAYER_RECONNECT_TIMEOUT_S) * 1000;
    const startedAt = mode === "drop" ? (this.dropAt ?? Date.now()) : Date.now();
    const deadline = startedAt + windowMs;
    let attempt = 0;
    let serverRejections = 0;

    while (!this.terminal && run === this.run) {
      const token = this.readToken();
      if (!token) break;
      try {
        const room = await getClient().reconnect(token);
        if (this.terminal || run !== this.run) {
          room.leave(true).catch(() => undefined);
          return;
        }
        this.adopt(room);
        return;
      } catch (error) {
        if (error instanceof ServerError || error instanceof MatchMakeError) serverRejections++;
      }
      // On a fresh page load, a server that answers "no such seat" means there is nothing to restore.
      if (mode === "restore" && serverRejections >= 3) break;
      if (Date.now() >= deadline) break;
      await sleep(backoffDelay(attempt++));
    }

    if (!this.terminal && run === this.run) {
      this.finish(mode === "restore" ? "no_session" : "lost");
    }
  }

  private tokenKey(): string {
    return this.role === "host"
      ? storageKeys.hostReconnectionToken(this.code)
      : storageKeys.playerReconnectionToken(this.code);
  }

  private readToken(): string | null {
    try {
      return localStorage.getItem(this.tokenKey());
    } catch {
      return null;
    }
  }

  private saveToken(room: Room): void {
    try {
      localStorage.setItem(this.tokenKey(), room.reconnectionToken);
    } catch {
      /* storage unavailable (private mode): reconnection after reload is simply not possible */
    }
  }

  private clearToken(): void {
    try {
      localStorage.removeItem(this.tokenKey());
    } catch {
      /* ignore */
    }
  }
}

type AnySession = RoomSession<HostSnapshot> | RoomSession<PlayerSnapshot>;
const sessions = new Map<string, AnySession>();

export function getHostSession(code: string): RoomSession<HostSnapshot> {
  const key = `host:${code}`;
  let session = sessions.get(key) as RoomSession<HostSnapshot> | undefined;
  if (!session) {
    session = new RoomSession<HostSnapshot>("host", code);
    sessions.set(key, session);
  }
  return session;
}

export function getPlayerSession(code: string): RoomSession<PlayerSnapshot> {
  const key = `player:${code}`;
  let session = sessions.get(key) as RoomSession<PlayerSnapshot> | undefined;
  if (!session) {
    session = new RoomSession<PlayerSnapshot>("player", code);
    sessions.set(key, session);
  }
  return session;
}

/** Drops every session of this tab (used before going back to the landing page). */
export function forgetAllSessions(): void {
  sessions.forEach((session) => session.dispose());
  sessions.clear();
}

/** Creates a room as host and registers its session. Returns the 6-letter code. */
export async function createHostRoom(): Promise<string> {
  const options: HostCreateOptions = { role: "host" };
  const room = await getClient().create(ROOM_NAME, options);
  const session = getHostSession(room.roomId);
  session.adopt(room);
  return room.roomId;
}
