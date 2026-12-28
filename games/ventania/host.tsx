"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import { useEventSound } from "@party-games/ui";
import { useState, type CSSProperties } from "react";
import { Final } from "./host-final";
import { Intro } from "./host-intro";
import { cueFor, TV_FONT } from "./host-logic";
import { HostMap } from "./host-map";
import { PhasePanel } from "./host-panels";
import { makeWho } from "./host-players";
import { Scenery } from "./host-scenery";
import { Sidebar } from "./host-sidebar";
import { Status } from "./host-status";
import { RulesSheet } from "./rules-sheet";
import { isGameEvent, type HostView, type Input } from "./types";

/** Corners of the frames on the TV, read from the sofa. */
const TV_FRAME = { "--vt-frame": "1.7vh" } as CSSProperties;

export default function VentaniaHost({ view, players, lastEvent }: HostViewProps<HostView, Input>) {
  useEventSound(lastEvent, (event) => (isGameEvent(event) ? cueFor(event) : null));
  const [rulesOpen, setRulesOpen] = useState(false);
  const openRules = () => setRulesOpen(true);
  const who = makeWho(view.seats, players);

  return (
    // One screen, no scrolling: the window minus the room header and margins.
    <div className="flex h-[calc(100dvh-10.5rem)] min-h-0 flex-col overflow-hidden">
      <Scenery />
      <div className="flex min-h-0 flex-1 flex-col" style={{ fontSize: TV_FONT, ...TV_FRAME }}>
        {view.phase === "intro" && <Intro view={view} who={who} onRules={openRules} />}
        {view.phase === "final" && <Final ranking={view.ranking ?? []} who={who} />}
        {view.phase !== "intro" && view.phase !== "final" && (
          <div className="flex min-h-0 flex-1 gap-[1em]">
            <div className="flex min-h-0 w-[24em] shrink-0 flex-col gap-[0.5em] overflow-hidden">
              <Status view={view} who={who} onRules={openRules} />
              <PhasePanel view={view} who={who} />
            </div>
            <HostMap view={view} players={players} />
            <Sidebar view={view} who={who} />
          </div>
        )}
      </div>
      {rulesOpen && <RulesSheet tv onClose={() => setRulesOpen(false)} />}
    </div>
  );
}
