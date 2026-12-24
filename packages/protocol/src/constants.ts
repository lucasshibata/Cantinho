/** Name of the single Colyseus room type that hosts a party (lobby + games). */
export const ROOM_NAME = "party";

/** Default ports in development. */
export const DEFAULT_REALTIME_PORT = 2567;
export const DEFAULT_WEB_PORT = 3000;

/**
 * Alphabet for room codes: uppercase A-Z without ambiguous letters I, O, L.
 * 23 letters -> 23^4 = 279,841 possible codes.
 */
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ";
export const ROOM_CODE_LENGTH = 6;

export const MIN_PLAYER_NAME_LENGTH = 1;
export const MAX_PLAYER_NAME_LENGTH = 16;

/** Hard limit of players in one room (individual games may have lower limits). */
export const MAX_PLAYERS_PER_ROOM = 12;

/** Most bots one room can hold (they count towards MAX_PLAYERS_PER_ROOM). */
export const MAX_BOTS_PER_ROOM = 6;

/** Names given to bots (pt-BR, at most MAX_PLAYER_NAME_LENGTH characters, unique). */
export const BOT_NAMES = [
  "Robô Zeca",
  "Robô Bia",
  "Robô Tião",
  "Robô Nina",
  "Robô Beto",
  "Robô Lu",
  "Robô Dani",
  "Robô Chico",
] as const;

/** Messages per second above which a client is disconnected (flood protection). */
export const MAX_CLIENT_MESSAGES_PER_SECOND = 120;

/**
 * Largest WebSocket message the server accepts (bytes): 1 MB of text a game may receive
 * (the trivia quiz file) plus the message envelope.
 */
export const MAX_MESSAGE_BYTES = 1024 * 1024 + 4 * 1024;

/** How long a player's seat is kept after a disconnection (seconds). */
export const PLAYER_RECONNECT_TIMEOUT_S = 180;

/** How long the room waits for the host to come back before being disposed (seconds). */
export const HOST_RECONNECT_TIMEOUT_S = 120;

/** How often a connected client sends a `ping` to detect a half-open socket (ms). */
export const HEARTBEAT_INTERVAL_MS = 4000;

/** No server message for this long means the connection is dead (ms). Must be > the interval. */
export const HEARTBEAT_TIMEOUT_MS = 9000;

/** After an on-demand probe (tab visible, back online, input sent), how long to wait for any reply (ms). */
export const PROBE_TIMEOUT_MS = 2500;

/** After sending an input, probe only if the server was silent for at least this long (ms). */
export const SEND_PROBE_QUIET_MS = 3000;

/** With everybody ready in the tutorial, how long until the match opens (ms). */
export const TUTORIAL_START_DELAY_MS = 2500;

/** Avatars a player can pick (emoji). The server assigns a free one when none is chosen. */
export const AVATARS = [
  "🐶",
  "🐱",
  "🦊",
  "🐼",
  "🐸",
  "🐵",
  "🦁",
  "🐯",
  "🐨",
  "🐷",
  "🐙",
  "🦄",
  "🐧",
  "🐢",
  "🦖",
  "🐝",
] as const;
export type Avatar = (typeof AVATARS)[number];

/** Player colors (hex). The server assigns a unique one per player. */
export const PLAYER_COLORS = [
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#06b6d4",
  "#3b82f6",
  "#6366f1",
  "#a855f7",
  "#ec4899",
  "#84cc16",
  "#f43f5e",
] as const;

/** localStorage key helpers (shared so web and tests agree). */
export const storageKeys = {
  playerReconnectionToken: (code: string) => `pg:player:${code}:token`,
  playerSeatKey: (code: string) => `pg:player:${code}:seat`,
  hostReconnectionToken: (code: string) => `pg:host:${code}:token`,
  playerName: "pg:player:name",
  playerAvatar: "pg:player:avatar",
} as const;
