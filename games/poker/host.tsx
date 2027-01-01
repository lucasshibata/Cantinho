"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import { usePreloadArt } from "@party-games/ui";
import { ALL_ART, poseFor } from "./art";
import { ARENA_H, ARENA_W } from "./host-layout";
import { HOST_CSS, useFirstSeen } from "./host-motion";
import { Final, Paused, Setup, Waiting } from "./host-screens";
import { Table } from "./host-table";
import { Backdrop, Mascot } from "./look";
import type { HostView } from "./types";
import { useGameSounds } from "./use-game-sounds";

/*
 * The arena is a box of ARENA_W x ARENA_H `em` that follows the screen (whatever is smaller,
 * height or width), and all it holds is measured in `em`: 9 seats fit the same way on a 720p
 * and on a 1080p TV. Only public information reaches this screen.
 */
const ARENA_EM = `min((100dvh - 12rem) / ${ARENA_H}, (100vw - 4rem) / ${ARENA_W})`;

export default function PokerHost({ view, players }: HostViewProps<HostView>) {
  useGameSounds(view);
  usePreloadArt(ALL_ART);
  const seen = useFirstSeen(view);
  const byId = new Map(players.map((p) => [p.id, p]));
  const table = view.phase === "hand" || view.phase === "result";

  return (
    <div className="flex flex-1 items-center justify-center text-white">
      <style>{HOST_CSS}</style>
      <Backdrop />
      <div
        className="pk-arena relative shrink-0"
        style={{ fontSize: ARENA_EM, width: `${ARENA_W}em`, height: `${ARENA_H}em` }}
      >
        {/* In the margin of the screen: no seat ever gets there. */}
        {view.phase !== "final" && <Mascot pose={poseFor(view)} className="absolute -left-[9em] bottom-[-0.5em] size-[13em]" />}
        {table && <Table view={view} byId={byId} seen={seen} />}
        {view.phase === "setup" && <Setup view={view} byId={byId} />}
        {view.phase === "waiting" && <Waiting view={view} byId={byId} />}
        {view.phase === "final" && <Final view={view} byId={byId} />}
        {view.phase !== "final" && <Paused view={view} />}
      </div>
    </div>
  );
}
