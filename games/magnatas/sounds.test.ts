import { describe, expect, it } from "vitest";
import { SOUNDS, SOUND_URLS, rollSounds, soundsFor, type SoundSnapshot } from "./sounds";
import type { GameEvent, LogEntry } from "./types";

const files = Object.keys(
  (import.meta as unknown as { glob(pattern: string): Record<string, unknown> }).glob("../../apps/web/public/magnatas/sons/*"),
).map((path) => path.replace("../../apps/web/public", ""));

const base: SoundSnapshot = { logSeq: 1, turnId: "a", phase: "free", price: 0, pieces: 2 };
const logOf = (...events: GameEvent[]): LogEntry[] => events.map((event, i) => ({ ...event, seq: i + 2 }));
const heard = (events: GameEvent[], now: Partial<SoundSnapshot> = {}, before: Partial<SoundSnapshot> = {}) =>
  soundsFor({ ...base, ...before }, { ...base, ...before, ...now }, logOf(...events));

const paid = (toIds: string[]): GameEvent => ({ type: "paid", playerId: "a", toIds, each: 10, reason: "card", space: 7 });

describe("sons do Magnatas", () => {
  it("cada som tem um arquivo próprio, e nenhum arquivo sobra", () => {
    expect([...SOUND_URLS].sort()).toEqual([...files].sort());
  });

  it("nada soa sem novidade, nem pelo que já estava no histórico", () => {
    expect(heard([])).toEqual([]);
    expect(heard([{ type: "salary", playerId: "a" }], {}, { logSeq: 2 })).toEqual([]);
  });

  it("o que chega junto soa na ordem em que aconteceu", () => {
    expect(heard([{ type: "salary", playerId: "a" }, paid(["b"])])).toEqual([SOUNDS.salary, SOUNDS.rent]);
    expect(heard([paid([])], { turnId: "b" })).toEqual([SOUNDS.tax, SOUNDS.turn]);
  });

  it("não repete o mesmo som numa rajada", () => {
    expect(heard([paid(["a"]), paid(["a"]), paid(["a"])])).toEqual([SOUNDS.rent]);
  });

  it("separa casa de hotel e compra de leilão", () => {
    const built = (level: number): GameEvent => ({ type: "built", playerId: "a", property: 1, level });
    const bought = (auction: boolean): GameEvent => ({ type: "bought", playerId: "a", property: 1, price: 60, auction, commission: null });
    expect(heard([built(4)])).toEqual([SOUNDS.house]);
    expect(heard([built(5)])).toEqual([SOUNDS.hotel]);
    expect(heard([bought(false)])).toEqual([SOUNDS.buy]);
    expect(heard([bought(true)])).toEqual([SOUNDS.auctioned]);
  });

  it("peças, começo, leilão, lances e fim", () => {
    expect(heard([], { pieces: 3 }, { phase: "pick" })).toEqual([SOUNDS.piece]);
    expect(heard([], { phase: "order" }, { phase: "pick" })).toEqual([SOUNDS.start]);
    expect(heard([], { phase: "auction" })).toEqual([SOUNDS.auction]);
    expect(heard([], { price: 10 }, { phase: "auction" })).toEqual([SOUNDS.bid]);
    expect(heard([{ type: "bankrupt", playerId: "a", toIds: [] }], { phase: "final", turnId: null })).toEqual([SOUNDS.bankrupt, SOUNDS.win]);
  });

  it("a dívida não avisa de novo depois de uma troca", () => {
    expect(heard([], { phase: "debt" })).toEqual([SOUNDS.debt]);
    expect(heard([], { phase: "debt" }, { phase: "trade" })).toEqual([]);
  });

  it("a última rodada toca no lugar da vez", () => {
    expect(heard([{ type: "last_round" }], { turnId: "b" })).toEqual([SOUNDS.lastRound]);
  });

  it("a dupla só soa depois que os dados pousam", () => {
    expect(rollSounds([2, 5])).toEqual([SOUNDS.roll]);
    const [roll, double] = rollSounds([3, 3]);
    expect(roll).toBe(SOUNDS.roll);
    expect(double).toMatchObject({ src: SOUNDS.double.src });
    expect(double?.delay).toBeGreaterThan(1);
  });
});
