"use client";

import { useEffect, useState } from "react";
import { AttackStage } from "@party-games/game-elemental-cards/attack-stage";
import type { AttackKind } from "@party-games/game-elemental-cards/attack-stage";
import type { Card, Element } from "@party-games/game-elemental-cards/server";

/** What can be watched: the six calm attacks, the three specials (10+) and a draw. */
const SCENES: { id: string; label: string; winner: Card; loser: Card; kind: AttackKind | null }[] =
  [
    {
      id: "water-fire",
      label: "Água vence fogo",
      ...pair("water", 4, "fire", 7),
      kind: "water-fire",
    },
    { id: "fire-ice", label: "Fogo vence gelo", ...pair("fire", 3, "ice", 8), kind: "fire-ice" },
    { id: "ice-water", label: "Gelo vence água", ...pair("ice", 5, "water", 9), kind: "ice-water" },
    { id: "fire-fire", label: "Fogo vence fogo", ...pair("fire", 8, "fire", 2), kind: "fire-fire" },
    {
      id: "water-water",
      label: "Água vence água",
      ...pair("water", 6, "water", 3),
      kind: "water-water",
    },
    { id: "ice-ice", label: "Gelo vence gelo", ...pair("ice", 9, "ice", 4), kind: "ice-ice" },
    {
      id: "fire-special",
      label: "Especial: Erupção",
      ...pair("fire", 12, "ice", 6),
      kind: "fire-special",
    },
    {
      id: "water-special",
      label: "Especial: Tsunami",
      ...pair("water", 11, "fire", 12),
      kind: "water-special",
    },
    {
      id: "ice-special",
      label: "Especial: Nevasca",
      ...pair("ice", 10, "water", 8),
      kind: "ice-special",
    },
    { id: "draw", label: "Empate", ...pair("fire", 5, "fire", 5), kind: null },
  ];

function pair(we: Element, wv: number, le: Element, lv: number): { winner: Card; loser: Card } {
  return {
    winner: { id: `${we}-${wv}`, element: we, value: wv },
    loser: { id: `${le}-${lv}`, element: le, value: lv },
  };
}

interface PlaygroundProps {
  /** From `?cena=<id>` (handy for screenshots); unknown ids open the first scene. */
  initialScene: string | null;
  /** From `?lado=direita`. */
  initialWinnerRight: boolean;
  /** From `?t=<ms>`: freezes every animation at that moment (to inspect a frame). */
  freezeAt: number | null;
  /** From `?tela=celular`: the shrunk stage, in the room it has on a phone. */
  phone: boolean;
}

export function AttackPlayground({
  initialScene,
  initialWinnerRight,
  freezeAt,
  phone,
}: PlaygroundProps) {
  const [state, setState] = useState({
    scene: SCENES.some((s) => s.id === initialScene) ? (initialScene as string) : "water-fire",
    winnerRight: initialWinnerRight,
  });
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (freezeAt === null || run > 0) return;
    const frame = requestAnimationFrame(() => {
      for (const animation of document.getAnimations()) {
        animation.pause();
        animation.currentTime = freezeAt;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [freezeAt, run]);

  const scene = SCENES.find((s) => s.id === state.scene) ?? SCENES[0];
  if (!scene) return null;
  const draw = scene.id === "draw";
  const winnerSide = { card: scene.winner, label: <Tag>{draw ? "Jogador A" : "Vencedor"}</Tag> };
  const loserSide = { card: scene.loser, label: <Tag>{draw ? "Jogador B" : "Perdedor"}</Tag> };

  return (
    <main className="flex min-h-dvh flex-col items-center gap-8 p-6">
      <nav className="flex flex-wrap justify-center gap-2">
        {SCENES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setState((old) => ({ ...old, scene: s.id }));
              setRun((n) => n + 1);
            }}
            className={
              s.id === scene.id
                ? "rounded-full bg-amber-300 px-4 py-2 font-black text-ink"
                : "rounded-full bg-ink-2/85 px-4 py-2 font-bold text-white ring-1 ring-white/30"
            }
          >
            {s.label}
          </button>
        ))}
      </nav>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setRun((n) => n + 1)}
          className="rounded-full bg-ink-2/85 px-4 py-2 font-bold text-white ring-1 ring-white/30"
        >
          Repetir
        </button>
        <button
          type="button"
          onClick={() => {
            setState((old) => ({ ...old, winnerRight: !old.winnerRight }));
            setRun((n) => n + 1);
          }}
          className="rounded-full bg-ink-2/85 px-4 py-2 font-bold text-white ring-1 ring-white/30"
        >
          Trocar lado ({state.winnerRight ? "vencedor à direita" : "vencedor à esquerda"})
        </button>
      </div>
      <div
        className={
          phone ? "flex h-[24rem] w-full max-w-[22rem] items-center justify-center" : "contents"
        }
      >
        <AttackStage
          fit={phone}
          key={`${scene.id}-${run}`}
          kind={scene.kind}
          winnerIndex={draw ? null : state.winnerRight ? 1 : 0}
          plays={state.winnerRight ? [loserSide, winnerSide] : [winnerSide, loserSide]}
          footer={<div className="text-3xl font-black text-amber-300">{scene.label}</div>}
        />
      </div>
    </main>
  );
}

function Tag({ children }: { children: string }) {
  return <div className="text-xl font-black text-white">{children}</div>;
}
