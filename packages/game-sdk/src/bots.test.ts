import { describe, expect, it } from "vitest";
import { between, createBotRunner, rollOnce, type BotPlan } from "./bots";

function setup(plans: Record<string, BotPlan<string> | null>) {
  let time = 0;
  const sent: string[] = [];
  const runner = createBotRunner<string>({
    botIds: () => Object.keys(plans),
    decide: (id) => plans[id] ?? null,
    submit: (id, input) => sent.push(`${id}:${input}`),
    now: () => time,
  });
  return {
    runner,
    sent,
    plans,
    advance: (ms: number) => {
      time += ms;
      runner.step();
    },
  };
}

describe("createBotRunner", () => {
  it("waits for the reaction time before sending", () => {
    const t = setup({ a: { key: "k", delayMs: 1000, input: "go" } });
    t.advance(0);
    t.advance(900);
    expect(t.sent).toEqual([]);
    t.advance(100);
    expect(t.sent).toEqual(["a:go"]);
  });

  it("keeps the first plan while the key does not change", () => {
    const t = setup({ a: { key: "k", delayMs: 1000, input: "first" } });
    t.advance(0);
    t.plans.a = { key: "k", delayMs: 5000, input: "second" };
    t.advance(1000);
    expect(t.sent).toEqual(["a:first"]);
  });

  it("starts over when the situation (key) changes", () => {
    const t = setup({ a: { key: "one", delayMs: 1000, input: "x" } });
    t.advance(0);
    t.advance(800);
    t.plans.a = { key: "two", delayMs: 1000, input: "y" };
    t.advance(0);
    t.advance(900);
    expect(t.sent).toEqual([]);
    t.advance(100);
    expect(t.sent).toEqual(["a:y"]);
  });

  it("drops the plan when the bot has nothing to do", () => {
    const t = setup({ a: { key: "k", delayMs: 1000, input: "x" } });
    t.advance(0);
    t.plans.a = null;
    t.advance(2000);
    t.plans.a = { key: "k", delayMs: 1000, input: "x" };
    t.advance(500);
    expect(t.sent).toEqual([]);
  });

  it("reset forgets pending plans", () => {
    const t = setup({ a: { key: "k", delayMs: 1000, input: "x" } });
    t.advance(0);
    t.runner.reset();
    t.advance(900);
    expect(t.sent).toEqual([]);
  });
});

describe("helpers", () => {
  it("rollOnce is stable per owner and key", () => {
    const owner = {};
    let n = 0;
    const random = () => ++n / 10;
    expect(rollOnce(owner, "a", random)).toBe(0.1);
    expect(rollOnce(owner, "a", random)).toBe(0.1);
    expect(rollOnce(owner, "b", random)).toBe(0.2);
    expect(rollOnce({}, "a", random)).toBe(0.3);
  });

  it("between interpolates", () => {
    expect(between(10, 20, 0)).toBe(10);
    expect(between(10, 20, 0.5)).toBe(15);
  });
});
