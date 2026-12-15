import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { decideBotInput } from "./bot";
import { type Ctx, applyInput, createInitialState, waitingOn } from "./rules";
import { act, give, kick, makeState, mustOk, player } from "./test-helpers";
import type { Input, State } from "./types";

const rnd = (): number => 0.3;

function decide(state: State, id: string): Input | null {
  return decideBotInput(state, id, rnd);
}

describe("decideBotInput: heuristics", () => {
  it("setup: class first, then equips the upgrade, then ready", () => {
    const state = makeState();
    state.phase = "setup";
    state.ready = [];
    give(state, "a", ["capacete-de-panela", "classe-brigao"]);
    const first = decide(state, "a");
    expect(first).toEqual({ type: "play_card", cardId: "classe-brigao" });
    mustOk(act(state, "a", first as Input));
    const second = decide(state, "a");
    expect(second).toEqual({ type: "equip", cardId: "capacete-de-panela" });
    mustOk(act(state, "a", second as Input));
    expect(decide(state, "a")).toEqual({ type: "ready" });
  });

  it("returns null when the seat is not awaited or the game is over", () => {
    const state = makeState();
    expect(decide(state, "b")).toBeNull();
    state.phase = "final";
    expect(decide(state, "a")).toBeNull();
  });

  it("door: kicks when there is nothing to manage", () => {
    expect(decide(makeState(), "a")).toEqual({ type: "kick_door" });
  });

  it("trouble: fights a weak monster, otherwise loots", () => {
    const state = makeState();
    state.phase = "trouble";
    player(state, "a").level = 4;
    give(state, "a", ["pombo-de-praca", "boleto-vencido"]);
    expect(decide(state, "a")).toEqual({ type: "look_for_trouble", cardId: "pombo-de-praca" });
    give(state, "a", ["boleto-vencido"]);
    expect(decide(state, "a")).toEqual({ type: "loot" });
  });

  it("sells unneeded gold on its own turn below level 9 and plays level ups", () => {
    const state = makeState();
    give(state, "a", ["colete-de-isopor", "pocao-feijoada", "pocao-energetico", "pocao-cafe-coado", "nivel-pix-errado"]);
    expect(decide(state, "a")).toEqual({ type: "play_card", cardId: "nivel-pix-errado" });
    player(state, "a").level = 9;
    const input = decide(state, "a");
    expect(input?.type).not.toBe("sell");
  });

  it("combat: plays a potion only if it flips the fight", () => {
    const state = makeState();
    kick(state, "pombo-de-praca");
    give(state, "a", ["pocao-energetico"]);
    expect(decide(state, "a")).toMatchObject({ type: "play_card", cardId: "pocao-energetico" });
    const hopeless = makeState();
    kick(hopeless, "boleto-vencido");
    give(hopeless, "a", ["pocao-feijoada"]);
    expect(decide(hopeless, "a")).toEqual({ type: "pass" });
  });

  it("combat: asks the strongest player for help with about half the treasure", () => {
    const state = makeState();
    kick(state, "boleto-vencido");
    player(state, "a").level = 3;
    player(state, "b").level = 9;
    player(state, "c").level = 10;
    const input = decide(state, "a");
    expect(input).toEqual({ type: "ask_help", helperId: "c", share: 2 });
    mustOk(act(state, "a", input as Input));
    // once refused, the same helper is not asked again this turn
    mustOk(act(state, "c", { type: "answer_help", accept: false }));
    expect(decide(state, "a")).toEqual({ type: "ask_help", helperId: "b", share: 2 });
  });

  it("combat: a non-fighter passes, but hinders a winning leader when it flips the fight", () => {
    const state = makeState();
    player(state, "a").level = 5;
    give(state, "b", ["mod-mau-humor"]);
    give(state, "c", ["mod-bombado"]);
    kick(state, "pombo-de-praca");
    expect(decide(state, "b")).toEqual({ type: "pass" });
    expect(decide(state, "c")).toMatchObject({ type: "play_card", cardId: "mod-bombado" });
  });

  it("answer_help: accepts for a share when the team wins, refuses a hopeless fight", () => {
    const state = makeState();
    player(state, "b").level = 6;
    kick(state, "pombo-de-praca");
    player(state, "a").level = 1;
    mustOk(act(state, "a", { type: "ask_help", helperId: "b", share: 1 }));
    expect(decide(state, "b")).toEqual({ type: "answer_help", accept: true });
    const hopeless = makeState();
    kick(hopeless, "boleto-vencido");
    mustOk(act(hopeless, "a", { type: "ask_help", helperId: "b", share: 2 }));
    expect(decide(hopeless, "b")).toEqual({ type: "answer_help", accept: false });
  });

  it("flee: rolls", () => {
    const state = makeState();
    kick(state, "boleto-vencido");
    mustOk(act(state, "a", { type: "pass" })); // b and c have nothing to play: auto-passed
    expect(state.phase).toBe("flee");
    expect(decide(state, "a")).toEqual({ type: "roll_flee" });
  });

  it("charity: gives away the least valuable cards", () => {
    const state = makeState();
    state.phase = "charity";
    player(state, "a").level = 9;
    give(state, "a", ["nivel-pix-errado", "pocao-cafe-coado", "pocao-feijoada", "boleto-vencido", "pocao-energetico", "pombo-de-praca", "mod-mau-humor"]);
    const input = decide(state, "a");
    expect(input?.type).toBe("charity");
    if (input?.type === "charity") {
      expect(input.cardIds).toHaveLength(2);
      expect(input.cardIds).not.toContain("nivel-pix-errado");
    }
  });
});

describe("decideBotInput: always accepted", () => {
  it("every awaited seat gets an input applyInput accepts, across seeded games", () => {
    for (let seed = 1; seed <= 24; seed++) {
      const random = seededRandom(seed * 77);
      let now = 0;
      const ctx: Ctx = { get now() { return now; }, random };
      const state = createInitialState([], ctx, { minSeats: 3 + (seed % 4) });
      for (let step = 0; step < 6000 && state.phase !== "final"; step++) {
        now += 400;
        const waiting = waitingOn(state);
        let chosen: { id: string; input: Input } | null = null;
        for (const id of waiting) {
          const input = decideBotInput(state, id, random);
          expect(input, `seed ${seed}, ${state.phase}, ${id}`).not.toBeNull();
          const probe = applyInput(structuredClone(state), id, input as Input, ctx);
          expect(probe.ok, `seed ${seed}, ${state.phase}: ${JSON.stringify(input)}`).toBe(true);
          chosen ??= { id, input: input as Input };
        }
        if (!chosen) break;
        mustOk(applyInput(state, chosen.id, chosen.input, ctx));
      }
      expect(state.phase, `seed ${seed}`).toBe("final");
    }
  }, 120_000);
});

