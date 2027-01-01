import { MARKET_SIZE } from "./config";
import type { Input } from "./types";

/* Strict validation of what a phone sends. */

const MAX_ID = 40;
const isId = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= MAX_ID;
const isInt = (value: unknown): value is number => Number.isSafeInteger(value);

export function parseInput(raw: unknown): Input | null {
  if (typeof raw !== "object" || raw === null) return null;
  const input = raw as Record<string, unknown>;
  switch (input.type) {
    case "pick":
      return isId(input.travelerId) ? { type: "pick", travelerId: input.travelerId } : null;
    case "move":
      return isInt(input.position) ? { type: "move", position: input.position } : null;
    case "buy": {
      const ids: unknown = input.itemIds;
      if (!Array.isArray(ids) || ids.length > MARKET_SIZE || !ids.every(isId)) return null;
      return new Set(ids).size === ids.length ? { type: "buy", itemIds: [...ids] } : null;
    }
    case "offer":
      return isInt(input.coins) ? { type: "offer", coins: input.coins } : null;
    case "eat":
      return input.dishId === null || isId(input.dishId) ? { type: "eat", dishId: input.dishId } : null;
    case "auto_play":
      return { type: "auto_play" };
    default:
      return null;
  }
}
