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

/** How long a player's seat is kept after a disconnection (seconds). */
export const PLAYER_RECONNECT_TIMEOUT_S = 180;

/** How long the room waits for the host to come back before being disposed (seconds). */
export const HOST_RECONNECT_TIMEOUT_S = 120;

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
  hostReconnectionToken: (code: string) => `pg:host:${code}:token`,
  playerName: "pg:player:name",
  playerAvatar: "pg:player:avatar",
} as const;
