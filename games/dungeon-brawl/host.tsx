"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import { Icon, cn, useEventSound } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { DungeonStyles, toKeyedEvent } from "./anim";
import { RequirementNamesContext } from "./card-view";
import { FinalPanel } from "./host-final";
import { Seat } from "./host-seat";
import { LevelBoard } from "./level-board";
import { CombatPanel, DoorPanel, ResultPanel } from "./host-stage";
import { LOG_ICON, PHASE_LABEL } from "./labels";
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
      <span aria-hidden className="w-[6rem]" />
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

function SidePanel({ view }: { view: HostView }) {
  return (
    <aside className="flex min-h-0 w-[22rem] shrink-0 flex-col gap-[0.6rem]">
      <div className="flex gap-[0.6rem] text-[1.2rem] font-black">
        <span className="flex-1 rounded-[0.75rem] bg-red-900 px-[0.6rem] py-[0.3rem] text-center text-white">
          <Icon name="doorGate" /> Masmorra {view.dungeonDeckCount}
        </span>
        <span className="flex-1 rounded-[0.75rem] bg-yellow-300 px-[0.6rem] py-[0.3rem] text-center text-yellow-950">
          <Icon name="chest" /> Tesouro {view.treasureDeckCount}
        </span>
      </div>
      <ol
        aria-label="Registro do jogo"
        className="flex min-h-0 flex-1 flex-col gap-[0.35rem] overflow-hidden rounded-[1rem] bg-black/30 p-[0.6rem]"
      >
        {[...view.log].reverse().slice(0, 14).map((entry, i) => (
          <li
            key={entry.id}
            className={cn("flex gap-[0.4rem] text-[1.1rem] leading-snug", i === 0 ? "font-black text-white" : "font-semibold text-white/75")}
          >
            <Icon name={LOG_ICON[entry.kind]} className="mt-[0.2em]" />
            <span>{entry.text}</span>
          </li>
        ))}
      </ol>
    </aside>
  );
}

export default function DungeonBrawlHost({ view, players, lastEvent }: HostViewProps<HostView>) {
  const byId = new Map(players.map((p) => [p.id, p]));
  const event = toKeyedEvent(lastEvent);
  const combat = view.combat;
  const final = view.phase === "final";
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
      <div className="flex min-h-0 flex-1 gap-[1rem]">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-[0.75rem]">
          {!final && <LevelBoard players={view.players} byId={byId} activeId={view.activeId} />}
          {!final && (
            <div className="grid grid-cols-3 gap-[0.6rem]">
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
            </div>
          )}
          <main className="flex min-h-0 flex-1 flex-col rounded-[1.5rem] bg-black/25 p-[1rem]">
            {final ? (
              <FinalPanel view={view} byId={byId} />
            ) : combat ? (
              <CombatPanel view={view} combat={combat} event={event} />
            ) : view.lastCombat ? (
              <ResultPanel view={view} summary={view.lastCombat} />
            ) : (
              <DoorPanel view={view} />
            )}
          </main>
        </div>
        <SidePanel view={view} />
      </div>
    </div>
    </RequirementNamesContext.Provider>
  );
}
