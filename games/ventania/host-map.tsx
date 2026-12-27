"use client";

import { DICE_THROW_MS } from "@party-games/dice";
import type { PublicPlayer } from "@party-games/protocol";
import { useEffect, useState } from "react";
import { BoardMap } from "./board-map";
import { AbsentBanner } from "./host-absent";
import { freshPiece, productionMarks } from "./host-logic";
import { HOST } from "./host-texts";
import { ResourceMark, RESOURCE_LOOK, SKY } from "./look";
import type { HostView } from "./types";

/** The roll whose dice already landed on the TV: the map must not tell the result before them. */
function useLandedRoll(phaseSeq: number, rolling: boolean): boolean {
  const [landed, setLanded] = useState<number | null>(null);
  useEffect(() => {
    if (!rolling) return;
    const timer = setTimeout(() => setLanded(phaseSeq), DICE_THROW_MS);
    return () => clearTimeout(timer);
  }, [phaseSeq, rolling]);
  return rolling && landed === phaseSeq;
}

export function HostMap({ view, players }: { view: HostView; players: readonly PublicPlayer[] }) {
  const colors = Object.fromEntries(players.map((p) => [p.id, p.color]));
  const fresh = freshPiece(view);
  const harvest = useLandedRoll(view.phaseSeq, view.phase === "dice");
  return (
    <div className="relative min-h-0 min-w-0 flex-1">
      <BoardMap
        view={view}
        colors={colors}
        litIsles={harvest ? view.production.map((p) => p.isleId) : []}
        freshCloud={fresh.cloud}
        freshEdge={fresh.edge}
        className="absolute inset-0 h-full w-full"
      >
        {harvest &&
          productionMarks(view).map((m, i) => (
            <g key={`${view.phaseSeq}:${m.key}`} transform={`translate(${m.x} ${m.y})`}>
              <g className="vt-jump" style={{ animationDelay: `${i * 0.06}s` }}>
                <rect
                  x={-40}
                  y={-23}
                  width={80}
                  height={46}
                  rx={23}
                  fill={SKY.cream}
                  stroke={RESOURCE_LOOK[m.resource].dark}
                  strokeWidth={5}
                />
                <text
                  x={-13}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={34}
                  fill={SKY.ink}
                >
                  +{m.amount}
                </text>
                <ResourceMark resource={m.resource} x={20} y={0} size={34} />
              </g>
            </g>
          ))}
      </BoardMap>
      {view.absent && !view.paused && (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center">
          <AbsentBanner key={view.absent.playerId} absent={view.absent} />
        </div>
      )}
      {view.paused && (
        <div className="absolute inset-0 flex items-center justify-center">
          <p
            className="max-w-[18em] rounded-2xl px-[1em] py-[0.5em] text-center text-[2em] font-black"
            style={{ background: SKY.cream, color: SKY.ink }}
          >
            {HOST.pausedBanner}
          </p>
        </div>
      )}
    </div>
  );
}
