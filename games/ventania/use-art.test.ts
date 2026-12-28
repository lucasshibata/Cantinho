import { describe, expect, it } from "vitest";
import { retryDelay, retryUrl } from "./use-art";

describe("retrying a picture", () => {
  it("waits longer each time, up to 8 s", () => {
    expect([1, 2, 3, 4, 5, 6].map(retryDelay)).toEqual([500, 1000, 2000, 4000, 8000, 8000]);
  });
  it("asks for another address, so the browser does not repeat the failure", () => {
    expect(retryUrl("/a.webp", 0)).toBe("/a.webp");
    expect(retryUrl("/a.webp", 2)).toBe("/a.webp?r=2");
  });
});
