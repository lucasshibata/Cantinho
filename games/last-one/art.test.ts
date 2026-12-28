import { describe, expect, it } from "vitest";
import { ALL_ART, cardArt, moodFor } from "./art";
import { latestPlay, seatOffset } from "./host-play";
import type { Card, LogEntry } from "./types";

/** Files that exist, as the site serves them. */
const files = new Set(
  Object.keys(
    (import.meta as unknown as { glob(pattern: string): Record<string, unknown> }).glob("../../apps/web/public/last-one/*.webp"),
  ).map((path) => path.replace("../../apps/web/public", "")),
);

const seven: Card = { id: "teal-7-0", kind: "number", color: "teal", value: 7 };
const played = { type: "played", playerId: "p-1", card: seven, color: "teal", count: 1, cut: false } as const;

describe("arte", () => {
  it("todos os arquivos existem", () => {
    expect(ALL_ART.filter((src) => !files.has(src))).toEqual([]);
  });

  it("toda carta tem uma moldura", () => {
    const wild: Card = { id: "wild-0", kind: "wild", color: null, value: null };
    for (const card of [null, seven, wild, { ...wild, kind: "wild4" as const }]) expect(ALL_ART).toContain(cardArt(card));
  });
});

describe("moodFor", () => {
  it("escolhe o mais marcante dos eventos que chegam juntos", () => {
    const drew = { type: "drew", playerId: "p-2", count: 2, reason: "forgot" } as const;
    expect(moodFor([{ type: "denounced", playerId: "p-2", byId: "p-1" }, drew])?.pose).toBe("susto");
    expect(moodFor([played, drew])?.word).toBe("+2");
    expect(moodFor([{ ...played, cut: true }])?.pose).toBe("corre");
  });

  it("jogada comum e compra de 1 não mudam a pose", () => {
    expect(moodFor([played, { type: "drew", playerId: "p-2", count: 1, reason: "choice" }])).toBeNull();
  });
});

describe("jogada na TV", () => {
  const log: LogEntry[] = [
    { seq: 4, event: played },
    { seq: 5, event: { ...played, playerId: "p-2" } },
    { seq: 6, event: { type: "skipped", playerId: "p-3" } },
  ];

  it("acha a última jogada nova e ignora as já vistas", () => {
    expect(latestPlay(log, 3)).toMatchObject({ seq: 5, playerId: "p-2" });
    expect(latestPlay(log, 5)).toBeNull();
  });

  it("a carta sai do lugar de quem jogou: o primeiro fica embaixo, e segue o sentido horário", () => {
    expect(seatOffset(0, 4).y).toBeCloseTo(40);
    expect(seatOffset(1, 4).x).toBeCloseTo(-42);
  });
});
