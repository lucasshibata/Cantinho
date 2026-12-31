import { describe, expect, it } from "vitest";
import { chosenName, setupOptions } from "./setup-options";
import { SETUP_MENUS } from "./types";

const view = { mission: "bus", map: "cross", difficulty: "hard" } as const;

describe("lists of the setup", () => {
  it.each(SETUP_MENUS)("%s: marks only the chosen one, with the name shown when closed", (menu) => {
    const options = setupOptions(view, menu);
    expect(options.length).toBeGreaterThan(2);
    expect(options.filter((o) => o.chosen).map((o) => o.name)).toEqual([chosenName(view, menu)]);
    expect(options.every((o) => o.input.type === menu)).toBe(true);
  });
});
