import { describe, expect, it } from "vitest";
import { PLANET, PORTAL } from "./board";
import { SOUNDS, SOUND_URLS, outcomeSounds, walkSound } from "./sounds";
import type { MoveOption, Outcome, SeatInfo } from "./types";

const files = Object.keys(
  (import.meta as unknown as { glob(pattern: string): Record<string, unknown> }).glob("../../apps/web/public/rota-estelar/sons/*.mp3"),
).map((path) => path.replace("../../apps/web/public", ""));

const seat = (playerId: string, position: 0 | 1 | 2, place: number | null = null): SeatInfo => ({
  playerId,
  position,
  ships: [1, 1, 1, 1],
  removed: false,
  place,
});
const options = { quick: false, field: false, fullRanking: false };
const view = { seats: [seat("a", 0), seat("b", 1)], options };

const move = (m: Partial<MoveOption>): MoveOption => ({ ship: 0, from: 1, to: 4, captured: [], ...m });
const outcome = (m: Partial<MoveOption> | null, extra: Partial<Outcome> = {}): Outcome => ({
  seq: 1,
  playerId: "a",
  die: 3,
  kind: m ? "move" : "stuck",
  move: m && move(m),
  extra: false,
  finished: false,
  ...extra,
});
const heard = (o: Outcome, v: Parameters<typeof outcomeSounds>[1] = view) => outcomeSounds(o, v).map((c) => c.src);

describe("sons da Rota Estelar", () => {
  it("cada som tem um arquivo próprio, e nenhum arquivo sobra", () => {
    expect([...SOUND_URLS].sort()).toEqual([...files].sort());
  });

  it("cada pouso tem o seu som, e a casa comum fica quieta", () => {
    expect(heard(outcome({}))).toEqual([]);
    expect(heard(outcome({ to: 8 }))).toEqual([SOUNDS.safe.src]);
    expect(heard(outcome({ from: 49, to: 52 }))).toEqual([SOUNDS.tunnel.src]);
    expect(heard(outcome({ from: 52, to: 54 }))).toEqual([]);
    expect(heard(outcome({ from: 54, to: PORTAL }))).toEqual([SOUNDS.portal.src]);
    expect(heard(outcome({ captured: [{ playerId: "b", ship: 0, from: 43 }] }))).toEqual([SOUNDS.capture.src]);
  });

  it("o foguete soa na saída do planeta, não no pouso", () => {
    expect(walkSound(move({ from: PLANET, to: 0 }))).toBe(SOUNDS.launch);
    expect(walkSound(move({}))).toBe(SOUNDS.step);
    expect(heard(outcome({ from: PLANET, to: 0 }))).toEqual([]);
  });

  it("o lançamento extra espera o som do pouso", () => {
    expect(outcomeSounds(outcome({}, { extra: true }), view)).toEqual([SOUNDS.again]);
    const [first, second] = outcomeSounds(outcome({ from: 54, to: PORTAL }, { extra: true }), view);
    expect(first).toBe(SOUNDS.portal);
    expect(second?.delay).toBeGreaterThan(0);
  });

  it("sem movimento, com 6 e no terceiro 6", () => {
    expect(heard(outcome(null))).toEqual([SOUNDS.stuck.src]);
    expect(heard(outcome(null, { extra: true }))).toEqual([SOUNDS.again.src]);
    expect(heard(outcome(null, { kind: "third_six" }))).toEqual([SOUNDS.thirdSix.src]);
  });

  it("a chegada só soa se os outros continuam jogando", () => {
    const done = outcome({ from: 54, to: PORTAL }, { finished: true });
    const seats = [seat("a", 0, 1), seat("b", 1), seat("c", 2)];
    const full = { ...options, fullRanking: true };
    expect(heard(done, { seats, options: full })).toEqual([SOUNDS.portal.src, SOUNDS.finished.src]);
    expect(heard(done, { seats, options })).toEqual([SOUNDS.portal.src]);
    expect(heard(done, { seats: seats.slice(0, 2), options: full })).toEqual([SOUNDS.portal.src]);
  });
});
