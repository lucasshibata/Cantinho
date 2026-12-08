import { ErrorCode, errorMessages } from "@party-games/protocol";
import { strings } from "../strings";

const knownCodes: ReadonlySet<string> = new Set(Object.values(ErrorCode));

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === "string" && knownCodes.has(value);
}

/** Colyseus matchmaking error code for an unknown room id. */
const MATCHMAKE_INVALID_ROOM_ID = 4212;

interface ErrorLike {
  message?: unknown;
  code?: unknown;
}

/** Turns anything thrown by the SDK while joining into a protocol error code, if recognizable. */
export function toErrorCode(error: unknown): ErrorCode | null {
  const { message, code } = (typeof error === "object" && error !== null ? error : {}) as ErrorLike;
  if (isErrorCode(message)) return message;
  if (code === MATCHMAKE_INVALID_ROOM_ID) return ErrorCode.RoomNotFound;
  if (typeof message === "string" && /not found|invalid.*room/i.test(message))
    return ErrorCode.RoomNotFound;
  return null;
}

/** pt-BR message for a join/reconnect failure. */
export function describeJoinError(error: unknown): string {
  const code = toErrorCode(error);
  if (code) return errorMessages[code];
  if (error instanceof TypeError) return strings.connection.serverUnreachable;
  return strings.errors.generic;
}
