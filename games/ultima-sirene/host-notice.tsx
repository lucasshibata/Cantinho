"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { cn } from "@party-games/ui";
import { ITEMS } from "./constants";
import { useAttackDice } from "./dice";
import { ItemGlyph, ZombieGlyph } from "./glyphs";
import { Face, nameIn, playerOf } from "./host-common";
import { eventText, hitCount } from "./host-logic";
import type { LogEntry } from "./types";

type Attack = Extract<LogEntry, { type: "attacked" }>;

function AttackCard({ attack, players }: { attack: Attack; players: readonly PublicPlayer[] }) {
  const nameOf = nameIn(players);
  const hits = hitCount(attack);
  const { tray, flying } = useAttackDice(attack);
  return (
    <>
      <p className="flex items-center gap-[0.5rem] text-[1.8rem] leading-tight">
        <Face player={playerOf(players, attack.playerId)} />
        <span className="max-w-[16rem] truncate">{nameOf(attack.playerId)}</span>
        <ItemGlyph kind={attack.weapon} className="size-[2.4rem]" />
        {ITEMS[attack.weapon].name}
      </p>
      {tray("py-[0.3rem] text-[4rem]")}
      {/* Keeps its room while the dice fly. */}
      <p
        className={cn(
          "flex items-center justify-center gap-[0.4rem] text-[1.6rem] leading-tight",
          flying && "invisible",
        )}
      >
        {hits} {hits === 1 ? "acerto" : "acertos"}
        {attack.kills.map((kind, i) => (
          <ZombieGlyph key={i} kind={kind} className="size-[2rem] text-rose-400" />
        ))}
        {attack.kills.length > 0 && (attack.kills.length === 1 ? "eliminado" : "eliminados")}
      </p>
      {!flying && attack.friendly.length > 0 && (
        <p className="rounded-lg bg-rose-600 px-[0.6rem] text-[1.5rem] leading-tight">
          Fogo amigo: {attack.friendly.map(nameOf).join(", ")}
        </p>
      )}
    </>
  );
}

/** The popup over the map in the phase of the survivors. Never blocks anything. */
export function Notice({
  notice,
  players,
}: {
  notice: LogEntry;
  players: readonly PublicPlayer[];
}) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[1rem] z-30 flex justify-center">
      <div
        key={notice.seq}
        className="flex max-w-[44rem] animate-pop-in flex-col items-center gap-[0.3rem] rounded-2xl bg-ink px-[1.4rem] py-[0.6rem] text-center ring-4 ring-pop-yellow motion-reduce:animate-none"
      >
        {notice.type === "attacked" ? (
          <AttackCard attack={notice} players={players} />
        ) : (
          <p className="text-[1.8rem] leading-tight">{eventText(notice, nameIn(players), [])}</p>
        )}
      </div>
    </div>
  );
}
