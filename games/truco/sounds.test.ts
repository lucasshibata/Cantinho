import { describe, expect, it } from "vitest";
import { RAISE_VOICE, SOUNDS, SOUND_URLS, SPECIAL_VOICE, soundsFor } from "./sounds";
import type { GameEvent, RaiseName } from "./types";

const files = Object.keys(
  (import.meta as unknown as { glob(pattern: string): Record<string, unknown> }).glob(
    "../../apps/web/public/truco/sons/*.mp3",
  ),
).map((path) => path.replace("../../apps/web/public", ""));

const srcs = (event: GameEvent, variant: "paulista" | "mineiro" = "paulista") =>
  soundsFor(event, variant).map((c) => c.src);

describe("sons do Truco", () => {
  it("cada som tem um arquivo próprio, e nenhum arquivo sobra", () => {
    expect([...SOUND_URLS].sort()).toEqual([...files].sort());
  });

  it("cada pedido bate na mesa e tem a própria voz", () => {
    for (const raise of Object.keys(RAISE_VOICE) as RaiseName[]) {
      expect(srcs({ type: "raised", playerId: "a", raise, value: 3 })).toEqual([SOUNDS.slam.src, RAISE_VOICE[raise].src]);
    }
  });

  it("a mão especial é narrada conforme a variante", () => {
    const start: GameEvent = { type: "hand_start", hand: 9, kind: "eleven", value: 3, vira: null };
    expect(srcs(start)).toContain(SPECIAL_VOICE.paulista.src);
    expect(srcs(start, "mineiro")).toContain(SPECIAL_VOICE.mineiro.src);
    expect(srcs({ ...start, kind: "normal" })).toEqual([SOUNDS.shuffle.src]);
  });
});
