import { createServer } from "node:net";
import type { Server } from "@colyseus/core";
import { Client, type Room as SdkRoom } from "@colyseus/sdk";
import type { AnyGame } from "@party-games/game-sdk";
import {
  ClientMessage,
  ROOM_NAME,
  ServerMessage,
  type ClientMessagePayloads,
  type ClientMessageType,
  type ErrorCode,
  type HostSnapshot,
  type JoinOptions,
  type PlayerSnapshot,
} from "@party-games/protocol";
import { createRealtimeServer } from "./server";

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, () => {
      const address = probe.address();
      const port = typeof address === "object" && address ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

type Snapshot = HostSnapshot | PlayerSnapshot;

/** Wraps an SDK room and records everything the server sends. */
export class TestClient<S extends Snapshot = Snapshot> {
  states: S[] = [];
  errors: ErrorCode[] = [];
  events: unknown[] = [];
  kicked = false;
  replaced = false;
  closing: string | null = null;
  private waiters: Array<() => void> = [];

  constructor(public room: SdkRoom) {
    this.bind(room);
  }

  bind(room: SdkRoom): void {
    this.room = room;
    room.onMessage(ServerMessage.State, (state: S) => {
      this.states.push(state);
      this.notify();
    });
    room.onMessage(ServerMessage.Error, (e: { code: ErrorCode }) => {
      this.errors.push(e.code);
      this.notify();
    });
    room.onMessage(ServerMessage.GameEvent, (e: { event: unknown }) => {
      this.events.push(e.event);
      this.notify();
    });
    room.onMessage(ServerMessage.Kicked, () => {
      this.kicked = true;
      this.notify();
    });
    room.onMessage(ServerMessage.SessionReplaced, () => {
      this.replaced = true;
      this.notify();
    });
    room.onMessage(ServerMessage.RoomClosing, (m: { reason: string }) => {
      this.closing = m.reason;
      this.notify();
    });
  }

  /** Stable player id once a snapshot arrived (hosts have none: falls back to the session). */
  get id(): string {
    const last = this.states.at(-1);
    return last && "you" in last ? last.you : this.room.sessionId;
  }

  get state(): S {
    const last = this.states.at(-1);
    if (!last) throw new Error("no state received yet");
    return last;
  }

  send<T extends ClientMessageType>(type: T, payload: ClientMessagePayloads[T]): void {
    this.room.send(type, payload);
  }

  input(input: unknown): void {
    this.send(ClientMessage.GameInput, { input });
  }

  /** Resolves once `check` is true (checked on every message). */
  async until(check: () => boolean, timeoutMs = 3000): Promise<void> {
    if (check()) return;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timeout waiting for condition")), timeoutMs);
      const waiter = (): void => {
        if (!check()) return;
        clearTimeout(timer);
        this.waiters = this.waiters.filter((w) => w !== waiter);
        resolve();
      };
      this.waiters.push(waiter);
    });
  }

  untilState(check: (state: S) => boolean): Promise<void> {
    return this.until(() => this.states.length > 0 && check(this.state));
  }

  async untilError(code: ErrorCode): Promise<void> {
    await this.until(() => this.errors.includes(code));
  }

  private notify(): void {
    for (const waiter of [...this.waiters]) waiter();
  }
}

export interface Harness {
  server: Server;
  url: string;
  host(): Promise<TestClient<HostSnapshot>>;
  player(
    name: string,
    options?: Partial<Extract<JoinOptions, { role: "player" }>>,
  ): Promise<TestClient<PlayerSnapshot>>;
  sdk: Client;
  stop(): Promise<void>;
}

export async function startHarness(games: readonly AnyGame[]): Promise<Harness> {
  const port = await freePort();
  const server = createRealtimeServer({ games });
  await server.listen(port, "127.0.0.1");
  const url = `ws://127.0.0.1:${port}`;
  const sdk = new Client(url);
  const clients: TestClient[] = [];
  let code = "";

  const track = <T extends Snapshot>(room: SdkRoom): TestClient<T> => {
    const client = new TestClient<T>(room);
    clients.push(client as unknown as TestClient);
    return client;
  };

  return {
    server,
    url,
    sdk,
    async host() {
      const room = await sdk.create(ROOM_NAME, { role: "host" } satisfies JoinOptions);
      code = room.roomId;
      return track<HostSnapshot>(room);
    },
    async player(name, options = {}) {
      const room = await sdk.joinById(code, { role: "player", name, ...options });
      const client = track<PlayerSnapshot>(room);
      await client.untilState(() => true);
      return client;
    },
    async stop() {
      for (const client of clients) client.room.connection.close();
      await server.gracefullyShutdown(false);
    },
  };
}
