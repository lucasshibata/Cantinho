import { describe, expect, it } from "vitest";
import { parseInput } from "./parse-input";

describe("parseInput", () => {
  it.each([
    { type: "start" },
    { type: "show" },
    { type: "set_config", config: { mode: "tournament", ante: true, turnSeconds: 15 } },
    { type: "act", seq: 3, action: { type: "raise", to: 120 } },
    { type: "act", seq: 0, action: { type: "fold" } },
    { type: "pre", pre: null },
    { type: "pre", pre: "call_any" },
    { type: "remove", playerId: "p-2" },
  ])("accepts %j", (input) => {
    expect(parseInput(JSON.parse(JSON.stringify(input)))).toEqual(input);
  });

  const act = (action: unknown, seq: unknown = 1) => ({ type: "act", seq, action });

  it.each([
    null,
    undefined,
    5,
    "start",
    [],
    ["start"],
    {},
    { type: "nope" },
    { type: "constructor" },
    { type: ["start"] },
    { type: "start", extra: 1 },
    JSON.parse('{"type":"start","__proto__":{"x":1}}'),
    Object.create({ type: "start" }),
    act({ type: "raise", to: 1.5 }),
    act({ type: "raise", to: -10 }),
    act({ type: "raise", to: 0 }),
    act({ type: "raise", to: Number.NaN }),
    act({ type: "raise", to: Number.POSITIVE_INFINITY }),
    act({ type: "raise", to: "100" }),
    act({ type: "raise" }),
    act({ type: "check", to: 5 }),
    act({ type: "bet", to: 5 }),
    act(null),
    act("fold"),
    act({ type: "fold" }, -1),
    act({ type: "fold" }, "1"),
    { type: "act", action: { type: "fold" } },
    { type: "pre", pre: "raise" },
    { type: "pre" },
    { type: "remove", playerId: "" },
    { type: "remove", playerId: 4 },
    { type: "remove", playerId: "x".repeat(65) },
    { type: "set_config" },
    { type: "set_config", config: {} },
    { type: "set_config", config: [] },
    { type: "set_config", config: { startingStack: 999 } },
    { type: "set_config", config: { smallBlind: "5" } },
    { type: "set_config", config: { ante: 1 } },
    { type: "set_config", config: { toString: "x" } },
    { type: "set_config", config: { mode: "cash", extra: true } },
    JSON.parse('{"type":"set_config","config":{"__proto__":{"ante":true}}}'),
  ])("rejects %j", (input) => {
    expect(parseInput(input)).toBeNull();
  });
});
