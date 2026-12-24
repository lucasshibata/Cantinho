"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { BoardMap } from "./board-map";
import { freshPiece, productionMarks } from "./host-logic";
import { HOST } from "./host-texts";
import { ResourceMark, RESOURCE_LOOK, SKY } from "./look";
import type { HostView } from "./types";

/** Sectors 3, 4 and 5 are at the bottom of the map: the storm banner goes to the other side. */
function stormBannerSide(sector: number): "top-[6%]" | "bottom-[6%]" {
  return sector >= 3 && sector <= 5 ? "top-[6%]" : "bottom-[6%]";
}

export function HostMap({ view, players }: { view: HostView; players: readonly PublicPlayer[] }) {
  const colors = Object.fromEntries(players.map((p) => [p.id, p.color]));
  const fresh = freshPiece(view.phase === "resolution" ? (view.resolved.at(-1) ?? null) : null);
  const windy = view.phase === "wind";
  return (
    <div className="relative min-h-0 min-w-0 flex-1">
      <BoardMap
        view={view}
        colors={colors}
        showWind={windy}
        freshNode={fresh.node}
        freshBridge={fresh.bridge}
        className="absolute inset-0 h-full w-full"
      >
        {windy &&
          productionMarks(view).map((m, i) => (
            <g key={`${view.phaseSeq}:${m.key}`} transform={`translate(${m.x} ${m.y})`}>
              <g className="vt-jump" style={{ animationDelay: `${0.6 + i * 0.08}s` }}>
                <rect
                  x={-36}
                  y={-23}
                  width={72}
                  height={46}
                  rx={23}
                  fill={SKY.cream}
                  stroke={RESOURCE_LOOK[m.resource].dark}
                  strokeWidth={5}
                />
                <text
                  x={-11}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={32}
                  fontWeight={900}
                  fill={SKY.ink}
                >
                  +{m.amount}
                </text>
                <ResourceMark resource={m.resource} x={18} y={0} size={32} />
              </g>
            </g>
          ))}
      </BoardMap>
      {view.phase === "storm_result" && view.storm && (
        <div
          className={`pointer-events-none absolute inset-x-0 flex justify-center ${stormBannerSide(view.storm.sector)}`}
        >
          <p
            key={view.phaseSeq}
            className="vt-card rounded-2xl px-[2rem] py-[0.5rem] text-center text-[2.5rem] font-black shadow-[0_6px_0_0_rgba(20,10,35,0.6)]"
            style={{ background: "#1c1633", color: "#ffc93c", border: `3px solid ${SKY.cream}` }}
          >
            {HOST.stormResult(view.storm.sector)}
          </p>
        </div>
      )}
      {view.paused && (
        <div className="absolute inset-0 flex items-center justify-center">
          <p
            className="max-w-[30rem] rounded-2xl px-[2rem] py-[1rem] text-center text-[2rem] font-black"
            style={{ background: SKY.cream, color: SKY.ink }}
          >
            {HOST.pausedBanner}
          </p>
        </div>
      )}
    </div>
  );
}
