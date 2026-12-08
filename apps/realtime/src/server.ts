import {
  createEndpoint,
  createRouter,
  defineRoom,
  defineServer,
  type Server,
} from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import type { AnyGame } from "@party-games/game-sdk";
import { ROOM_NAME } from "@party-games/protocol";
import { createPartyRoom } from "./party-room";
import type { Timers } from "./timers";

export interface RealtimeServerOptions {
  games: readonly AnyGame[];
  /** Overrides the timers used by games (tests). */
  timers?: Timers;
}

const health = createEndpoint("/health", { method: "GET" }, async () => ({ ok: true }));

/**
 * Builds (without listening) the Colyseus server that serves party rooms.
 * CORS: Colyseus answers matchmaking and router requests with permissive headers by default.
 */
export function createRealtimeServer({ games, timers }: RealtimeServerOptions): Server {
  return defineServer({
    transport: new WebSocketTransport(),
    greet: false,
    gracefullyShutdown: false,
    rooms: { [ROOM_NAME]: defineRoom(createPartyRoom(games, timers)) },
    routes: createRouter({ health }),
  });
}
