import {
  LEVEL_MINUTES_CHOICES,
  SMALL_BLIND_CHOICES,
  STACK_CHOICES,
  TURN_SECONDS_CHOICES,
} from "./constants";
import type { Action, Input, MatchConfig, PreAction } from "./types";

type Fields = Record<string, unknown>;

const MAX_ID_LENGTH = 64;

/** A plain object (as parsed from JSON) with exactly these own keys, or null. */
function fields(value: unknown, keys: readonly string[]): Fields | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const proto: unknown = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return null;
  const own = Object.keys(value);
  if (own.length !== keys.length || !keys.every((k) => own.includes(k))) return null;
  return value as Fields;
}

const own = (value: unknown, key: string): unknown =>
  typeof value === "object" && value !== null && Object.hasOwn(value, key)
    ? (value as Fields)[key]
    : undefined;

const isCount = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;

const oneOf = <T>(choices: readonly T[], value: unknown): value is T =>
  choices.includes(value as T);

const CONFIG_CHECKS: Record<keyof MatchConfig, (value: unknown) => boolean> = {
  mode: (v) => v === "cash" || v === "tournament",
  startingStack: (v) => oneOf(STACK_CHOICES, v),
  smallBlind: (v) => oneOf(SMALL_BLIND_CHOICES, v),
  turnSeconds: (v) => oneOf(TURN_SECONDS_CHOICES, v),
  levelMinutes: (v) => oneOf(LEVEL_MINUTES_CHOICES, v),
  ante: (v) => typeof v === "boolean",
};

function parseConfig(value: unknown): Partial<MatchConfig> | null {
  if (typeof value !== "object" || value === null) return null;
  const keys = Object.keys(value);
  if (keys.length === 0 || !fields(value, keys)) return null;
  const valid = keys.every(
    (key) =>
      Object.hasOwn(CONFIG_CHECKS, key) && CONFIG_CHECKS[key as keyof MatchConfig](own(value, key)),
  );
  return valid ? ({ ...value } as Partial<MatchConfig>) : null;
}

function parseAction(value: unknown): Action | null {
  const type = own(value, "type");
  if (type === "raise") {
    const to = own(value, "to");
    return fields(value, ["type", "to"]) && isCount(to) && to > 0 ? { type, to } : null;
  }
  if (type !== "fold" && type !== "check" && type !== "call" && type !== "all_in") return null;
  return fields(value, ["type"]) ? { type } : null;
}

const PRE_ACTIONS: readonly (PreAction | null)[] = ["fold", "check_fold", "call_any", null];
const BARE = ["start", "show", "rebuy", "sit_out", "sit_in", "pause", "resume", "end"] as const;

/** Validates an untrusted input. Returns a fresh object, or null when malformed. */
export function parseInput(input: unknown): Input | null {
  const type = own(input, "type");
  if (oneOf(BARE, type)) return fields(input, ["type"]) ? { type } : null;
  if (type === "set_config") {
    const config = fields(input, ["type", "config"]) && parseConfig(own(input, "config"));
    return config ? { type, config } : null;
  }
  if (type === "act") {
    const seq = own(input, "seq");
    const action = parseAction(own(input, "action"));
    return fields(input, ["type", "seq", "action"]) && isCount(seq) && action
      ? { type, seq, action }
      : null;
  }
  if (type === "pre") {
    const pre = own(input, "pre");
    return fields(input, ["type", "pre"]) && oneOf(PRE_ACTIONS, pre) ? { type, pre } : null;
  }
  if (type === "remove") {
    const playerId = own(input, "playerId");
    const valid =
      typeof playerId === "string" && playerId.length > 0 && playerId.length <= MAX_ID_LENGTH;
    return fields(input, ["type", "playerId"]) && valid ? { type, playerId } : null;
  }
  return null;
}
