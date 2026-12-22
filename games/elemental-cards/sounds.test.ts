import { describe, expect, it } from "vitest";
import { ATTACK_KINDS, SPECIAL_ATTACK_KINDS } from "./attacks";
import { CHARGE_SOUNDS, IMPACT_SOUNDS, SOUNDS, SOUND_URLS, soundFor } from "./sounds";

describe("sons", () => {
  it("cada momento tem o próprio arquivo", () => {
    expect(new Set(SOUND_URLS).size).toBe(SOUND_URLS.length);
    expect(SOUND_URLS).toHaveLength(
      ATTACK_KINDS.length + SPECIAL_ATTACK_KINDS.length + Object.keys(SOUNDS).length,
    );
  });

  it("o impacto corta a carga do golpe especial", () => {
    for (const kind of SPECIAL_ATTACK_KINDS) {
      expect(CHARGE_SOUNDS[kind].channel).toBeDefined();
      expect(IMPACT_SOUNDS[kind].channel).toBe(CHARGE_SOUNDS[kind].channel);
    }
  });

  it("duelo empatado não toca a vitória", () => {
    expect(soundFor({ type: "game_over", winnerIds: ["p-1"] })).toBe(SOUNDS.gameOver);
    expect(soundFor({ type: "game_over", winnerIds: [] })).toBe(SOUNDS.draw);
  });
});
