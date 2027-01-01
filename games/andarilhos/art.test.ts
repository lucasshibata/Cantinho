import { describe, expect, it } from "vitest";
import { ALL_ART } from "./art";

/** Files that exist, as the site serves them. */
const found = (import.meta as unknown as { glob(pattern: string): Record<string, unknown> }).glob(
  "../../apps/web/public/andarilhos/**/*.webp",
);
const files = Object.keys(found).map((path) => path.replace("../../apps/web/public", ""));

describe("arte", () => {
  it("todos os arquivos existem, sem repetir, e nenhum sobra", () => {
    expect(ALL_ART.filter((src) => !files.includes(src))).toEqual([]);
    // The lobby loads the icon.
    expect(files.filter((f) => !ALL_ART.includes(f))).toEqual(["/andarilhos/hub-icon.webp"]);
    expect(new Set(ALL_ART).size).toBe(ALL_ART.length);
  });
});
