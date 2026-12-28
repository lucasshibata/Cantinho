import { describe, expect, it } from "vitest";
import * as art from "./art";
import { ORDERS } from "./cards";

/** Files that exist, as the site serves them. */
const files = new Set(
  Object.keys(
    (import.meta as unknown as { glob(pattern: string): Record<string, unknown> }).glob(
      "../../apps/web/public/ventania/**/*.webp",
    ),
  ).map((path) => path.replace("../../apps/web/public", "")),
);

describe("arte", () => {
  it("todo caminho usado existe na pasta pública", () => {
    const fixed = Object.values(art).flatMap((value) =>
      typeof value === "string" ? [value] : typeof value === "object" ? Object.values(value) : [],
    );
    const used = [
      ...fixed,
      ...ORDERS.map((o) => art.orderArt(o.id)),
      ...[1, 2, 3, 4, 5, 6].map(art.dieArt),
    ];
    expect(used.length).toBeGreaterThan(50);
    expect(used.filter((path) => !files.has(path))).toEqual([]);
  });
});
