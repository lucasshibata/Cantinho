import { existsSync } from "node:fs";
import { join } from "node:path";
import { SOUND_URLS } from "@party-games/game-bingo/sounds";
import { expect, it } from "vitest";

const PUBLIC_DIR = join(import.meta.dirname, "../../public");

it("every Bingo sound exists", () => {
  expect(SOUND_URLS.filter((url) => !existsSync(join(PUBLIC_DIR, url)))).toEqual([]);
});
