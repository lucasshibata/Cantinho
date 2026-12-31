import { describe, expect, it } from "vitest";
import {
  amountAt,
  buttonsFor,
  clampAmount,
  confirmationFor,
  positionOf,
  presets,
  raiseAction,
  raiseLabel,
  sliderSteps,
  stepDown,
  stepUp,
  type Raise,
} from "./controller-logic";
import type { ActionOptions } from "./types";

const raise: Raise = { kind: "raise", min: 40, max: 995, halfPot: 60, pot: 2_000 };
const options = (change: Partial<ActionOptions> = {}): ActionOptions => ({
  canCheck: false,
  callAmount: 20,
  callIsAllIn: false,
  raise,
  ...change,
});

describe("slider", () => {
  it("hits min and max exactly, with the big blind as the step", () => {
    const last = sliderSteps(raise, 10);
    expect(amountAt(0, raise, 10)).toBe(40);
    expect(amountAt(1, raise, 10)).toBe(50);
    expect(amountAt(last - 1, raise, 10)).toBe(990);
    expect(amountAt(last, raise, 10)).toBe(995);
    expect(positionOf(995, raise, 10)).toBe(last);
    expect(positionOf(40, raise, 10)).toBe(0);
    expect(positionOf(63, raise, 10)).toBe(2);
  });

  it("walks up and down from any value and stays inside", () => {
    expect(stepUp(40, raise, 10)).toBe(50);
    expect(stepUp(63, raise, 10)).toBe(70);
    expect(stepUp(990, raise, 10)).toBe(995);
    expect(stepUp(995, raise, 10)).toBe(995);
    expect(stepDown(995, raise, 10)).toBe(990);
    expect(stepDown(63, raise, 10)).toBe(60);
    expect(stepDown(40, raise, 10)).toBe(40);
  });

  it("clamps the shortcuts", () => {
    expect(presets(raise).map((p) => p.value)).toEqual([40, 60, 995, 995]);
    expect(clampAmount(1, raise)).toBe(40);
  });
});

describe("buttons", () => {
  it("offers check or call, raise and all-in", () => {
    expect(buttonsFor(options()).middle.label).toBe("Pagar 20");
    expect(buttonsFor(options({ canCheck: true, callAmount: 0 })).middle.action).toEqual({ type: "check" });
    expect(buttonsFor(options()).allIn).toBe(true);
    expect(buttonsFor(options()).raise).toBe(raise);
  });

  it("hides what is not allowed", () => {
    expect(buttonsFor(options({ raise: null }))).toMatchObject({ allIn: false, raise: null });
    expect(buttonsFor(options({ callIsAllIn: true, callAmount: 300, raise: null })).middle.label).toBe("All-in 300");
    // Only the all-in is a legal raise: no slider.
    expect(buttonsFor(options({ raise: { ...raise, min: 995 } }))).toMatchObject({ allIn: true, raise: null });
  });

  it("names the bet or raise with what will be sent", () => {
    expect(raiseLabel(60, raise)).toBe("Aumentar para 60");
    expect(raiseLabel(60, { ...raise, kind: "bet" })).toBe("Apostar 60");
    expect(raiseLabel(995, raise)).toBe("All-in 995");
    expect(raiseAction(60, raise)).toEqual({ type: "raise", to: 60 });
    expect(raiseAction(995, raise)).toEqual({ type: "all_in" });
  });
});

describe("confirmation", () => {
  it("asks before putting everything in", () => {
    expect(confirmationFor({ type: "all_in" }, options())).not.toBeNull();
    expect(confirmationFor({ type: "call" }, options({ callIsAllIn: true }))).not.toBeNull();
    expect(confirmationFor({ type: "raise", to: 995 }, options())).not.toBeNull();
    expect(confirmationFor({ type: "call" }, options())).toBeNull();
    expect(confirmationFor({ type: "raise", to: 500 }, options())).toBeNull();
  });

  it("asks before folding only when checking is free", () => {
    expect(confirmationFor({ type: "fold" }, options({ canCheck: true }))).not.toBeNull();
    expect(confirmationFor({ type: "fold" }, options())).toBeNull();
    expect(confirmationFor({ type: "check" }, options({ canCheck: true }))).toBeNull();
  });
});
