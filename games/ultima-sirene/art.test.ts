import { describe, expect, it } from "vitest";
import { ALL_ART } from "./art";

const files = new Set(
  Object.keys(
    (import.meta as unknown as { glob(pattern: string): Record<string, unknown> }).glob(
      "../../apps/web/public/ultima-sirene/**/*.webp",
    ),
  ).map((path) => path.replace("../../apps/web/public", "")),
);

describe("art of Última Sirene", () => {
  it("has a file for every picture", () => {
    expect(ALL_ART.filter((src) => !files.has(src))).toEqual([]);
    expect(new Set(ALL_ART).size).toBe(ALL_ART.length);
  });

  it("uses every file, but the blocks of the map and the icon of the lobby", () => {
    const others = [...files].filter((f) => !ALL_ART.includes(f) && !f.includes("/blocos/"));
    expect(others).toEqual(["/ultima-sirene/hub-icon.webp"]);
  });
});
