import { describe, expect, it } from "vitest";
import { LAND_MS, LAST_PLAY_MS } from "./host-play";
import { SOUNDS, SOUND_URLS, soundsFor } from "./sounds";
import type { Card, CardKind } from "./types";

const files = Object.keys(
  (import.meta as unknown as { glob(pattern: string): Record<string, unknown> }).glob(
    "../../apps/web/public/last-one/sons/*.mp3",
  ),
).map((path) => path.replace("../../apps/web/public", ""));

const played = (kind: CardKind, cut = false) => {
  const card: Card = { id: `${kind}-0`, kind, color: "teal", value: kind === "number" ? 7 : null };
  return soundsFor({ type: "played", playerId: "a", card, color: "teal", count: 1, cut }, 0);
};
const srcs = (plan: { clips: { src: string }[] }) => plan.clips.map((c) => c.src);

describe("sons do Last One", () => {
  it("cada som tem um arquivo próprio, e nenhum arquivo sobra", () => {
    expect([...SOUND_URLS].sort()).toEqual([...files].sort());
  });

  it("a carta só bate quando pousa na mesa, e a ação soa logo depois", () => {
    expect(played("number").clips).toEqual([{ ...SOUNDS.card, delay: LAND_MS / 1000 }]);
    expect(srcs(played("draw2"))).toEqual([SOUNDS.card.src, SOUNDS.draw2.src]);
    expect(srcs(played("wild4"))).toEqual([SOUNDS.card.src, SOUNDS.wild4.src]);
    expect(srcs(played("number", true))).toEqual([SOUNDS.cut.src]);
  });

  it("a compra do +2 espera a carta e soa uma vez por carta", () => {
    const { hold } = played("draw2");
    const { clips } = soundsFor({ type: "drew", playerId: "b", count: 2, reason: "effect" }, hold);
    expect(clips).toHaveLength(2);
    expect(clips[0]?.delay).toBe(hold);
    expect(clips[1]?.delay).toBeGreaterThan(hold);
  });

  it("uma compra acumulada enorme não vira uma metralhadora", () => {
    const plan = soundsFor({ type: "drew", playerId: "b", count: 20, reason: "effect" }, 0);
    expect(plan.clips.length).toBeLessThanOrEqual(6);
  });

  it("comprar por escolha soa na hora", () => {
    const plan = soundsFor({ type: "drew", playerId: "b", count: 1, reason: "choice" }, 2);
    expect(plan.clips[0]?.delay).toBe(0);
  });

  it("a vitória espera a última jogada sair da tela", () => {
    const plan = soundsFor({ type: "game_over", winnerIds: ["a"] }, 0);
    expect(plan.clips).toEqual([{ ...SOUNDS.win, delay: LAST_PLAY_MS / 1000 }]);
  });
});
