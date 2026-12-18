"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import { Icon, useEventSound } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { DungeonStyles, toKeyedEvent } from "./anim";
import { RequirementNamesContext } from "./card-view";
import { AbsentBanner } from "./host-absent";
import { FinalPanel } from "./host-final";
import { HostOverlays, KICK_MS } from "./host-overlays";
import { Seat } from "./host-seat";
import { LevelBoard } from "./level-board";
import { CombatPanel, DoorPanel, ResultPanel } from "./host-stage";
import { PHASE_LABEL } from "./labels";
import { isGameEvent } from "./types";
import type { GameEvent, HostView } from "./types";

function TopBar({ view }: { view: HostView }) {
  const active = view.players.find((p) => p.id === view.activeId);
  return (
    <header className="flex items-center justify-between gap-[1rem] text-[1.75rem] font-black">
      <span className="text-white/80">Turno {view.turn}</span>
      <span className="text-pop-yellow">
        {view.phase !== "final" && active ? `Vez de ${active.name} · ` : ""}
        {PHASE_LABEL[view.phase]}
      </span>
      <span className="flex gap-[0.6rem] text-[1.2rem]">
        <span className="rounded-[0.75rem] bg-red-900 px-[0.8rem] py-[0.3rem] text-white">
          <Icon name="doorGate" /> Masmorra {view.dungeonDeckCount}
        </span>
        <span className="rounded-[0.75rem] bg-yellow-300 px-[0.8rem] py-[0.3rem] text-yellow-950">
          <Icon name="chest" /> Tesouro {view.treasureDeckCount}
        </span>
      </span>
    </header>
  );
}

/** Sound for each game event; `levels` remembers each player's last level to tell up from down. */
function soundFor(event: GameEvent, levels: Map<string, number>): "door" | "card" | "levelUp" | "levelDown" | "dice" | "wrong" | "death" | "win" | "coin" | null {
  switch (event.type) {
    case "door_opened":
      return "door";
    case "card_played":
      return "card";
    case "combat_won":
      return "coin";
    case "flee_roll":
      return event.success ? "dice" : "wrong";
    case "death":
      return "death";
    case "game_over":
      return "win";
    case "level_changed": {
      const before = levels.get(event.playerId) ?? 1;
      levels.set(event.playerId, event.level);
      return event.level >= before ? "levelUp" : "levelDown";
    }
  }
}

export default function DungeonBrawlHost({ view, players, lastEvent }: HostViewProps<HostView>) {
  const byId = new Map(players.map((p) => [p.id, p]));
  const event = toKeyedEvent(lastEvent);
  const combat = view.combat;
  const final = view.phase === "final";
  const kicked = event?.event.type === "door_opened" && event.event.faceUp;
  const levels = useRef(new Map<string, number>());
  useEventSound(lastEvent, (raw) => (isGameEvent(raw) ? soundFor(raw, levels.current) : null));
  useEffect(() => {
    for (const p of view.players) levels.current.set(p.id, p.level);
  }, [view.players]);
  return (
    <RequirementNamesContext.Provider value={view.requirementNames}>
    <div className="flex min-h-0 flex-1 flex-col gap-[0.75rem]">
      <DungeonStyles />
      <TopBar view={view} />
      {view.absent && !final && <AbsentBanner absent={view.absent} />}
      {final ? (
        <main className="flex min-h-0 flex-1 flex-col rounded-[1.5rem] bg-black/25 p-[1rem]">
          <FinalPanel view={view} byId={byId} />
        </main>
      ) : (
        <div className="flex min-h-0 flex-1 gap-[1rem]">
          {/* Left: the card(s) of the round. */}
          <main
            className="relative flex min-h-0 w-[25rem] shrink-0 flex-col overflow-y-auto rounded-[1.5rem] bg-black/25 p-[1rem]"
            // The card of a kicked door flips in only when the door has flown off.
            style={{ ["--db-flip-delay" as string]: kicked ? `${KICK_MS - 400}ms` : "0s" }}
          >
            <HostOverlays event={event} players={view.players} />
            {combat ? (
              <CombatPanel view={view} combat={combat} event={event} />
            ) : view.lastCombat ? (
              <ResultPanel view={view} summary={view.lastCombat} />
            ) : (
              <DoorPanel view={view} />
            )}
          </main>
          {/* Center: the map. */}
          <div className="flex min-h-0 min-w-0 flex-1 items-center justify-center">
            <LevelBoard players={view.players} byId={byId} activeId={view.activeId} className="h-full" />
          </div>
          {/* Right: the players. */}
          <aside aria-label="Jogadores" className="flex min-h-0 w-[25rem] shrink-0 flex-col gap-[0.5rem] overflow-y-auto">
            {view.players.map((info) => (
              <Seat
                key={info.id}
                info={info}
                human={byId.get(info.id)}
                active={info.id === view.activeId}
                fighting={combat?.fighterId === info.id}
                helping={combat?.helperId === info.id}
                passed={combat?.passed.includes(info.id) ?? false}
                event={event}
              />
            ))}
          </aside>
        </div>
      )}
    </div>
    </RequirementNamesContext.Provider>
  );
}
