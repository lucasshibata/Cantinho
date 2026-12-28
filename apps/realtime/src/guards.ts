import { ErrorCode, sanitizePlayerName, type Avatar } from "@party-games/protocol";
import { isAvatar } from "./player-slots";

export type ParseResult<T> = { ok: true; value: T } | { ok: false; code: ErrorCode };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const invalid = (code: ErrorCode = ErrorCode.InvalidMessage): { ok: false; code: ErrorCode } => ({
  ok: false,
  code,
});

export function parseSelectGame(payload: unknown): ParseResult<{ gameId: string }> {
  if (!isRecord(payload) || typeof payload.gameId !== "string" || payload.gameId.length > 64) {
    return invalid();
  }
  return { ok: true, value: { gameId: payload.gameId } };
}

export function parseTutorialReady(payload: unknown): ParseResult<{ ready: boolean }> {
  if (!isRecord(payload) || typeof payload.ready !== "boolean") return invalid();
  return { ok: true, value: { ready: payload.ready } };
}

export function parseKickPlayer(payload: unknown): ParseResult<{ playerId: string }> {
  if (!isRecord(payload) || typeof payload.playerId !== "string" || payload.playerId.length > 64) {
    return invalid();
  }
  return { ok: true, value: { playerId: payload.playerId } };
}

/** Same payload as kicking: the id of the player (here, a bot) to remove. */
export const parseRemoveBot = parseKickPlayer;

/** Same payload as kicking: the id of the player who becomes the VIP. */
export const parseTransferVip = parseKickPlayer;

export function parseGameInput(payload: unknown): ParseResult<{ input: unknown }> {
  if (!isRecord(payload) || !("input" in payload)) return invalid();
  return { ok: true, value: { input: payload.input } };
}

export function parsePing(payload: unknown): ParseResult<{ sentAt: number }> {
  if (
    !isRecord(payload) ||
    typeof payload.sentAt !== "number" ||
    !Number.isFinite(payload.sentAt)
  ) {
    return invalid();
  }
  return { ok: true, value: { sentAt: payload.sentAt } };
}

export function parseUpdateProfile(
  payload: unknown,
): ParseResult<{ name?: string; avatar?: Avatar }> {
  if (!isRecord(payload)) return invalid();
  const value: { name?: string; avatar?: Avatar } = {};
  if (payload.name !== undefined) {
    const name = sanitizePlayerName(payload.name);
    if (name === null) return invalid(ErrorCode.InvalidName);
    value.name = name;
  }
  if (payload.avatar !== undefined) {
    if (!isAvatar(payload.avatar)) return invalid();
    value.avatar = payload.avatar;
  }
  if (value.name === undefined && value.avatar === undefined) return invalid();
  return { ok: true, value };
}

const PLAYER_KEY_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

function isPlayerKey(value: unknown): value is string {
  return typeof value === "string" && PLAYER_KEY_PATTERN.test(value);
}

export type ParsedJoinOptions =
  { role: "host" } | { role: "player"; name: string; avatar: unknown; playerKey?: string };

/** Validates the options a client sends when creating/joining a room. */
export function parseJoinOptions(options: unknown): ParseResult<ParsedJoinOptions> {
  if (!isRecord(options)) return invalid();
  if (options.role === "host") return { ok: true, value: { role: "host" } };
  if (options.role === "player") {
    const name = sanitizePlayerName(options.name);
    if (name === null) return invalid(ErrorCode.InvalidName);
    const key = options.playerKey;
    if (key !== undefined && !isPlayerKey(key)) return invalid();
    return {
      ok: true,
      value: {
        role: "player",
        name,
        avatar: options.avatar,
        ...(key !== undefined ? { playerKey: key } : {}),
      },
    };
  }
  return invalid();
}
