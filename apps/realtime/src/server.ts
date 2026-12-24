import {
  createEndpoint,
  createRouter,
  defineRoom,
  defineServer,
  matchMaker,
  type Server,
} from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import type { AnyGame } from "@party-games/game-sdk";
import { MAX_MESSAGE_BYTES, ROOM_NAME, isValidRoomCode } from "@party-games/protocol";
import { createPartyRoom } from "./party-room";
import type { Timers } from "./timers";

/**
 * Transport keep-alive. The client detects dead sockets itself (heartbeat), so the server
 * tolerates mobile jitter: a socket is dropped after PING_MAX_RETRIES unanswered pings,
 * i.e. about PING_INTERVAL_MS * PING_MAX_RETRIES (12 s).
 */
const PING_INTERVAL_MS = 4000;
const PING_MAX_RETRIES = 3;

export interface RealtimeServerOptions {
  games: readonly AnyGame[];
  /** Overrides the timers used by games (tests). */
  timers?: Timers;
}

const health = createEndpoint("/health", { method: "GET" }, async () => ({ ok: true }));

/** GET /rooms/:code -> { exists }: lets the join form check a code before opening the join screen. */
const roomExists = createEndpoint("/rooms/:code", { method: "GET" }, async (ctx) => {
  const code = String((ctx.params as Record<string, string> | undefined)?.code ?? "").toUpperCase();
  if (!isValidRoomCode(code)) return { exists: false };
  const found = await matchMaker.findRoomsByIds([code]);
  const room = found.get(code);
  return { exists: Boolean(room) && !room?.locked };
});

/**
 * Builds (without listening) the Colyseus server that serves party rooms.
 * CORS: Colyseus answers matchmaking and router requests with permissive headers by default.
 */
export function createRealtimeServer({ games, timers }: RealtimeServerOptions): Server {
  return defineServer({
    transport: new WebSocketTransport({
      pingInterval: PING_INTERVAL_MS,
      pingMaxRetries: PING_MAX_RETRIES,
      // The default (4 KB) would drop a TV sending a quiz file.
      maxPayload: MAX_MESSAGE_BYTES,
    }),
    greet: false,
    gracefullyShutdown: false,
    rooms: { [ROOM_NAME]: defineRoom(createPartyRoom(games, timers)) },
    routes: createRouter({ health, roomExists }),
  });
}
