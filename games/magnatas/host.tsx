"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import { useState } from "react";
import { Board } from "./board-view";
import { Center, useDice, useShownCard } from "./host-center";
import { SidePanel } from "./host-panel";
import { BOARD_ASPECT } from "./host-logic";
import { AuctionScreen, Final, Order, Setup } from "./host-screens";
import { useHostSounds } from "./host-sounds";
import type { HostView } from "./types";
import { useWalk } from "./use-walk";

/** The board takes the height the shell leaves; the panel takes the rest of the width. */
const BOARD_WIDTH = `min((100dvh - 9rem) * ${BOARD_ASPECT}, 68vw)`;

/** While `busy`, keeps what was on the screen before: results wait for their animation. */
function useHeld<T>(value: T, busy: boolean): T {
  const [held, setHeld] = useState(value);
  if (!busy && held !== value) setHeld(value);
  return busy ? held : value;
}

export default function MagnatasHost({ view, players }: HostViewProps<HostView>) {
  const { tray, flying } = useDice(view);
  const walk = useWalk(view.motion, flying);
  const busy = flying || walk.walking;
  const shown = useHeld(view, busy);
  const card = useShownCard(view, busy);
  useHostSounds(shown, view.rollSeq);

  if (view.phase === "setup") return <Setup view={view} />;
  if (view.phase === "order") return <Order view={view} players={players} />;
  if (view.phase === "final") return <Final view={view} players={players} />;

  // Whoever is walking is drawn on the way; the others follow the state on the screen.
  const pawns = view.seats
    .filter((s) => !s.out)
    .map((s) => ({ playerId: s.playerId, position: s.playerId === walk.playerId ? walk.position : s.position }));

  return (
    <div className="flex flex-1 items-start justify-center gap-[1rem]">
      <div className="shrink-0" style={{ width: `calc(${BOARD_WIDTH})` }}>
        <Board
          layout={view.layout}
          properties={shown.properties}
          pawns={pawns}
          players={players}
          turnId={view.turnId}
          walkingId={walk.playerId}
          stepMs={walk.stepMs}
        >
          <Center view={view} shown={shown} card={card} players={players} tray={tray} busy={busy} />
        </Board>
      </div>
      <div className="flex min-w-0 max-w-[52rem] flex-1 flex-col gap-[0.5rem]" style={{ height: `calc(${BOARD_WIDTH} / ${BOARD_ASPECT})` }}>
        <SidePanel view={shown} players={players} />
      </div>
      {view.phase === "auction" && !busy && <AuctionScreen view={view} players={players} />}
    </div>
  );
}
