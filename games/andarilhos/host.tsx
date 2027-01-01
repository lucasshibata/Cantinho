"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import { usePreloadArt } from "@party-games/ui";
import { ALL_ART } from "./art";
import { Awards } from "./host-awards";
import { StopCard } from "./host-card";
import { Final } from "./host-final";
import { Header } from "./host-header";
import { ARENA_H, ARENA_W } from "./host-logic";
import { TripMap } from "./host-map";
import { Notice } from "./host-notice";
import { Pick } from "./host-pick";
import { Players } from "./host-players";
import { HOST_CSS } from "./host-style";
import { Scenery } from "./look";
import type { HostView } from "./types";
import { useGameSounds } from "./use-game-sounds";
import { useWalk } from "./use-walk";

/*
 * The arena is a box of ARENA_W x ARENA_H `em` that follows the screen (whatever is smaller,
 * height or width) and everything inside is measured in `em`: 720p and 1080p look the same.
 */
const ARENA_EM = `min((100dvh - 9.5rem) / ${ARENA_H}, (100vw - 4.5rem) / ${ARENA_W})`;

export default function AndarilhosHost({ view, players, lastEvent }: HostViewProps<HostView>) {
  usePreloadArt(ALL_ART);
  const walking = useWalk(view);
  useGameSounds(view, lastEvent, walking?.step ?? 0);
  const byId = new Map(players.map((p) => [p.id, p]));
  const playerOf = (id: string) => byId.get(id);
  const nameOf = (id: string) => byId.get(id)?.name ?? "Jogador";

  return (
    <div className="flex flex-1 items-center justify-center">
      <style>{HOST_CSS}</style>
      <Scenery />
      <div className="relative shrink-0" style={{ fontSize: ARENA_EM, width: `${ARENA_W}em`, height: `${ARENA_H}em` }}>
        {view.phase === "pick" ? (
          <Pick view={view} playerOf={playerOf} />
        ) : view.phase === "awards" ? (
          <Awards view={view} playerOf={playerOf} />
        ) : view.phase === "final" ? (
          <Final view={view} playerOf={playerOf} />
        ) : (
          <div className="flex h-full flex-col justify-between">
            <Header view={view} playerOf={playerOf} />
            <div className="relative">
              <TripMap view={view} walking={walking} playerOf={playerOf} />
              <StopCard view={view} playerOf={playerOf} />
            </div>
            <Players view={view} playerOf={playerOf} />
          </div>
        )}
        {view.phase !== "final" && <Notice view={view} nameOf={nameOf} />}
      </div>
    </div>
  );
}
