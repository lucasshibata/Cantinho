"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import { usePreloadArt } from "@party-games/ui";
import { ALL_ART, poseFor } from "./art";
import { Banners } from "./host-banners";
import { Final } from "./host-final";
import { InfoPanel, ScorePanel, specialRibbon } from "./host-panels";
import { Setup } from "./host-setup";
import { Stage } from "./host-stage";
import { Table, TABLE_W } from "./host-table";
import { Mascot } from "./look";
import type { HostView } from "./types";
import { useGameSounds } from "./use-game-sounds";

/** The final screen shares the page with the countdown of the room scoreboard. */
const FINAL_RESERVED_REM = 17;

export default function TrucoHost({ view, players }: HostViewProps<HostView>) {
  usePreloadArt(ALL_ART);
  useGameSounds(view.log, view.options.variant);
  const byId = new Map(players.map((p) => [p.id, p]));

  if (view.phase === "setup") {
    return (
      <Stage>
        <Setup view={view} byId={byId} />
      </Stage>
    );
  }
  if (view.phase === "final") {
    return (
      <Stage reservedRem={FINAL_RESERVED_REM}>
        <Final view={view} byId={byId} />
      </Stage>
    );
  }
  const raised = view.pending ? `${view.hand}-${view.pending.value}` : "calm";
  return (
    <Stage>
      <div className="flex h-full justify-between">
        <div className="w-[19em]">
          <ScorePanel view={view} />
        </div>
        {/* The key restarts the knock on the table at each raise. */}
        <div className="relative h-full" style={{ width: `${TABLE_W}em` }}>
          <div
            key={raised}
            className={view.pending ? "tr-shake absolute inset-0" : "absolute inset-0"}
          >
            <Table view={view} byId={byId} />
          </div>
          {/* Under the bottom left seat: always free. During a call it shouts from the banner. */}
          {!view.pending && <Mascot pose={poseFor(view)} className="absolute -bottom-[1em] -left-[1.5em] size-[10.5em]" />}
          <Banners
            view={view}
            ribbon={
              view.phase === "playing" || view.phase === "trick_end" ? specialRibbon(view) : null
            }
          />
        </div>
        <div className="w-[19em]">
          <InfoPanel view={view} />
        </div>
      </div>
    </Stage>
  );
}
