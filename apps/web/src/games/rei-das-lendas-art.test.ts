import { existsSync } from "node:fs";
import { join } from "node:path";
import { allArtUrls, cardArtUrl } from "@party-games/game-rei-das-lendas/art";
import { CARD_DEFS } from "@party-games/game-rei-das-lendas/cards";
import { SOUND_URLS } from "@party-games/game-rei-das-lendas/sounds";
import { describe, expect, it } from "vitest";

const PUBLIC_DIR = join(import.meta.dirname, "../../public");

describe("Rei das Lendas art files", () => {
  it("every card has its illustration on disk", () => {
    const missing = CARD_DEFS.map((c) => c.id).filter(
      (id) => !existsSync(join(PUBLIC_DIR, cardArtUrl(id))),
    );
    expect(missing).toEqual([]);
  });

  it("every preloaded image exists", () => {
    expect(allArtUrls().filter((url) => !existsSync(join(PUBLIC_DIR, url)))).toEqual([]);
  });

  it("every sound exists", () => {
    expect(SOUND_URLS.filter((url) => !existsSync(join(PUBLIC_DIR, url)))).toEqual([]);
  });
});
