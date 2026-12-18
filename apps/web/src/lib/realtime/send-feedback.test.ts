import { describe, expect, it } from "vitest";
import { shouldToastSendFailure } from "./send-feedback";

describe("shouldToastSendFailure", () => {
  it("toasts the first failure", () => {
    expect(shouldToastSendFailure(100, null)).toBe(true);
  });
  it("throttles within the interval", () => {
    expect(shouldToastSendFailure(2000, 1000, 3000)).toBe(false);
  });
  it("toasts again after the interval", () => {
    expect(shouldToastSendFailure(4000, 1000, 3000)).toBe(true);
  });
});
