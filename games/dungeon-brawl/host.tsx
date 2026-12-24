"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import { cn, playClip, usePreloadClips } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { DungeonStyles, toKeyedEvent, type KeyedEvent } from "./anim";
import { RequirementNamesContext } from "./card-view";
import { AbsentBanner } from "./host-absent";
import { FinalPanel } from "./host-final";
import { HostOverlays, KICK_MS } from "./host-overlays";
import { Seat } from "./host-seat";
import { LevelBoard } from "./level-board";
import { CombatPanel, DoorPanel, ResultPanel } from "./host-stage";
import { PHASE_LABEL } from "./labels";
import { SOUND_URLS, soundsFor } from "./sounds";
import { TV_ART, signStyle } from "./tv-art";
import { Art, TableBackdrop, usePreloadTvArt } from "./tv-look";
import type { HostView } from "./types";

/** Up to this many players fit in a single column. */
const ONE_COLUMN_SEATS = 3;

function DeckCount({ src, label, count }: { src: string; label: string; count: number }) {
  return (
    <span aria-label={`${label}: ${count} cartas`} className="flex items-center gap-[0.4rem]">
      <Art src={src} className="h-[3.2rem]" />
      <span className="flex flex-col leading-none [text-shadow:0_2px_0_#1c0f06]">
        <span className="text-[1rem] text-white/85">{label}</span>
        <span className="text-[1.7rem] tabular-nums">{count}</span>
      </span>
    </span>
  );
}

function TopBar({ view }: { view: HostView }) {
  const active = view.players.find((p) => p.id === view.activeId);
  return (
    <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-[1rem] text-[1.75rem] font-black">
      <span className="text-white [text-shadow:0_2px_0_#1c0f06]">Turno {view.turn}</span>
      <span
        className="px-[2.2rem] py-[0.55rem] leading-tight text-amber-100 [text-shadow:0_2px_0_#2a1608]"
        style={signStyle}
      >
        {view.phase !== "final" && active ? `Vez de ${active.name} · ` : ""}
        {PHASE_LABEL[view.phase]}
      </span>
      <span className="flex justify-end gap-[1.25rem]">
        <DeckCount src={TV_ART.dungeonDeck} label="Masmorra" count={view.dungeonDeckCount} />
        <DeckCount src={TV_ART.treasureDeck} label="Tesouro" count={view.treasureDeckCount} />
      </span>
    </header>
  );
}

/** Plays the sounds of each new event; consequences sent in the same burst wait for their turn. */
function useGameSounds(event: KeyedEvent | null, players: HostView["players"]): void {
  usePreloadClips(SOUND_URLS);
  const seen = useRef<number | null>(null);
  /** When (`performance.now()`) the next consequence may sound. */
  const freeAt = useRef(0);
  /** Last known level of each player, to tell up from down. */
  const levels = useRef(new Map<string, number>());
  useEffect(() => {
    if (!event || seen.current === event.key) return;
    seen.current = event.key;
    const e = event.event;
    const now = performance.now();
    const before = e.type === "level_changed" ? (levels.current.get(e.playerId) ?? 1) : 1;
    const plan = soundsFor(e, Math.max(0, freeAt.current - now) / 1000, before);
    freeAt.current = now + plan.hold * 1000;
    if (e.type === "level_changed") levels.current.set(e.playerId, e.level);
    for (const clip of plan.clips) playClip(clip);
  }, [event]);
  useEffect(() => {
    for (const p of players) levels.current.set(p.id, p.level);
  }, [players]);
}

export default function DungeonBrawlHost({ view, players, lastEvent }: HostViewProps<HostView>) {
  const byId = new Map(players.map((p) => [p.id, p]));
  const event = toKeyedEvent(lastEvent);
  const combat = view.combat;
  const final = view.phase === "final";
  const twoColumns = view.players.length > ONE_COLUMN_SEATS;
  const kicked = event?.event.type === "door_opened" && event.event.faceUp;
  useGameSounds(event, view.players);
  usePreloadTvArt();
  return (
    <RequirementNamesContext.Provider value={view.requirementNames}>
    {/* Fixed height (screen minus the room header): the page never scrolls and the map always fits. */}
    <div className="flex h-[calc(100dvh-9.5rem)] min-h-0 flex-col gap-[0.75rem]">
      <DungeonStyles />
      <TableBackdrop />
      <TopBar view={view} />
      {view.absent && !final && <AbsentBanner absent={view.absent} />}
      {final ? (
        <main className="flex min-h-0 flex-1 flex-col rounded-[1.5rem] bg-[#1c0f06]/80 p-[1rem]">
          <FinalPanel view={view} byId={byId} />
        </main>
      ) : (
        <div className="flex min-h-0 flex-1 gap-[1rem]">
          {/* Left: the card(s) of the round. */}
          <main
            className="relative flex min-h-0 w-[25rem] shrink-0 flex-col px-[2.3rem] py-[2.4rem]"
            style={{
              background: `url(${TV_ART.panel}) center / 100% 100% no-repeat`,
              // The card of a kicked door flips in only when the door has flown off.
              ["--db-flip-delay" as string]: kicked ? `${KICK_MS - 400}ms` : "0s",
            }}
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
            <LevelBoard players={view.players} byId={byId} activeId={view.activeId} className="h-full [filter:drop-shadow(0_0.6rem_0.5rem_rgb(0_0_0/0.55))]" />
          </div>
          {/* Right: the players, in two columns when one would not fit the height of the TV. */}
          <aside
            aria-label="Jogadores"
            className={cn(
              "grid min-h-0 shrink-0 content-start gap-[0.5rem] overflow-y-auto p-[0.4rem]",
              twoColumns ? "w-[min(44rem,41vw)] grid-cols-2" : "w-[25rem] grid-cols-1",
            )}
          >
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
                compact={view.players.length > 2}
              />
            ))}
          </aside>
        </div>
      )}
    </div>
    </RequirementNamesContext.Provider>
  );
}
