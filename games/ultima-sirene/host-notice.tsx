"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import { ITEMS, WEAPONS, isWeapon } from "./constants";
import { ItemGlyph, ZombieGlyph } from "./glyphs";
import { Face, dieIcon, nameIn, playerOf } from "./host-common";
import { eventText, hitCount } from "./host-logic";
import type { LogEntry } from "./types";

type Attack = Extract<LogEntry, { type: "attacked" }>;

function AttackCard({ attack, players }: { attack: Attack; players: readonly PublicPlayer[] }) {
  const nameOf = nameIn(players);
  const hits = hitCount(attack);
  const shot = isWeapon(attack.weapon) && WEAPONS[attack.weapon].range > 0;
  return (
    <>
      <p className="flex items-center gap-[0.5rem] text-[1.8rem] leading-tight">
        <Face player={playerOf(players, attack.playerId)} />
        <span className="max-w-[16rem] truncate">{nameOf(attack.playerId)}</span>
        <ItemGlyph kind={attack.weapon} className="size-[2.4rem]" />
        {ITEMS[attack.weapon].name}
      </p>
      <p className="flex justify-center gap-[0.4rem] text-[3.2rem] leading-none">
        {attack.dice.map((value, i) => (
          <Icon
            key={i}
            name={dieIcon(value)}
            label={`Dado ${value}`}
            className={cn(
              value >= attack.hits ? "text-pop-yellow" : "text-white/35",
              shot && value === 1 && attack.friendly.length > 0 && "text-rose-500",
            )}
          />
        ))}
      </p>
      <p className="flex items-center justify-center gap-[0.4rem] text-[1.6rem] leading-tight">
        {hits} {hits === 1 ? "acerto" : "acertos"}
        {attack.kills.map((kind, i) => (
          <ZombieGlyph key={i} kind={kind} className="size-[2rem] text-rose-400" />
        ))}
        {attack.kills.length > 0 && (attack.kills.length === 1 ? "eliminado" : "eliminados")}
      </p>
      {attack.friendly.length > 0 && (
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
