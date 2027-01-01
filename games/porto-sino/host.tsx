"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import { usePreloadArt } from "@party-games/ui";
import { ALL_ART } from "./art";
import { ARENA_H, ARENA_W } from "./host-layout";
import { Final, Paused, Setup } from "./host-screens";
import { HOST_CSS } from "./host-style";
import { Table } from "./host-table";
import { Backdrop } from "./look";
import type { HostView } from "./types";
import { useGameSounds } from "./use-game-sounds";

/*
 * The arena is a box of ARENA_W x ARENA_H `em` that follows the screen (whatever is smaller,
 * height or width), and all it holds is measured in `em`: 6 seats fit the same way on a 720p
 * and on a 1080p TV. Only public information reaches this screen.
 */
const ARENA_EM = `min((100dvh - 12rem) / ${ARENA_H}, (100vw - 4rem) / ${ARENA_W})`;

export default function PortoSinoHost({ view, players }: HostViewProps<HostView>) {
  useGameSounds(view.log);
  usePreloadArt(ALL_ART);
  const byId = new Map(players.map((p) => [p.id, p]));
  // A seat keeps its name after the player leaves the room.
  const nameOf = (id: string) => view.seats.find((s) => s.playerId === id)?.name ?? byId.get(id)?.name ?? "Jogador";

  return (
    <div className="flex flex-1 items-center justify-center text-white">
      <style>{HOST_CSS}</style>
      <Backdrop />
      <div className="relative shrink-0" style={{ fontSize: ARENA_EM, width: `${ARENA_W}em`, height: `${ARENA_H}em` }}>
        {view.phase === "setup" ? (
          <Setup view={view} byId={byId} />
        ) : view.phase === "final" ? (
          <Final view={view} byId={byId} />
        ) : (
          // Remounted on a rematch: the seats forget the losses of the last match.
          <Table key={view.match} view={view} byId={byId} nameOf={nameOf} />
        )}
        {view.phase !== "final" && <Paused view={view} />}
      </div>
    </div>
  );
}
