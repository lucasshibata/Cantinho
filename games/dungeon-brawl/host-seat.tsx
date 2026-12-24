"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { eventKeyFor, type KeyedEvent } from "./anim";
import { CardChip } from "./card-view";
import { TV_ART, seatFrame, seatFrameStyle } from "./tv-art";
import type { PublicPlayerInfo } from "./types";

export interface SeatProps {
  info: PublicPlayerInfo;
  human: PublicPlayer | undefined;
  active: boolean;
  fighting: boolean;
  helping: boolean;
  passed: boolean;
  event: KeyedEvent | null;
  /** Full table: the items go in pairs, long names are cut and gaps shrink, so three rows fit the TV. */
  compact?: boolean;
}

function Badge({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("rounded-full px-[0.6rem] py-[0.1rem] text-[1rem] font-black", className)}>
      {children}
    </span>
  );
}

/** One seat of the table: avatar, level, power, class/race, equipment and badges. */
export function Seat({ info, human, active, fighting, helping, passed, event, compact = false }: SeatProps) {
  const levelKey = eventKeyFor(event, "level_changed", info.id);
  const deathKey = eventKeyFor(event, "death", info.id);
  return (
    <div
      key={deathKey ?? "seat"}
      className={cn(
        "relative flex min-w-0 flex-col",
        compact ? "gap-[0.25rem] px-[1.1rem] py-[0.95rem]" : "gap-[0.35rem] p-[1.3rem]",
        active && "db-glow",
        info.dead && "db-death opacity-70",
      )}
      style={seatFrameStyle(seatFrame({ active, fighting, helping }))}
    >
      <div className="flex items-center gap-[0.6rem]">
        {human ? (
          <InlineAvatar player={human} className={compact ? "text-[2rem]" : "text-[2.5rem]"} />
        ) : (
          <span aria-hidden className="text-[2.2rem] leading-none">
            <Icon name="bot" />
          </span>
        )}
        <span
          className="min-w-0 flex-1 truncate text-[1.5rem] font-black"
          style={{ color: human?.color ?? "#e2e8f0" }}
        >
          {info.name}
        </span>
        <span
          key={levelKey ?? "lvl"}
          className={cn(
            "flex shrink-0 items-center justify-center bg-contain bg-center bg-no-repeat font-black leading-none text-[#3b2410]",
            compact ? "h-[2.9rem] w-[2.9rem] text-[1.9rem]" : "h-[3.5rem] w-[3.5rem] text-[2.3rem]",
            levelKey !== null && "db-pop",
          )}
          style={{ backgroundImage: `url(${TV_ART.medal})` }}
          aria-label={`Nível ${info.level}`}
        >
          {info.level}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-[0.35rem] text-[1.1rem] font-bold">
        <span aria-label={`Poder ${info.power}`}><Icon name="swords" /> {info.power}</span>
        <span aria-label={`${info.handCount} cartas na mão`}><Icon name="cards" /> {info.handCount}</span>
        {info.isBot && !compact && <Badge className="bg-slate-600 text-white"><Icon name="bot" /> Bot</Badge>}
        {info.autopilot && !info.isBot && <Badge className="bg-amber-300 text-amber-950">{compact ? "Piloto" : "Piloto automático"}</Badge>}
        {info.dead && <Badge className="bg-slate-300 text-slate-900"><Icon name="deadly" /> Morto</Badge>}
        {fighting && <Badge className="bg-red-300 text-red-950">Lutando</Badge>}
        {helping && <Badge className="bg-emerald-300 text-emerald-950">Ajudando</Badge>}
        {passed && <Badge className="bg-white/20 text-white">Passou</Badge>}
      </div>
      <div className={cn(compact ? "grid grid-cols-2 gap-[0.25rem] text-[0.95rem]" : "flex flex-wrap gap-[0.3rem] text-[1rem]")}>
        {info.classCard && <CardChip card={info.classCard} truncate={compact} />}
        {info.raceCard && <CardChip card={info.raceCard} truncate={compact} />}
        {info.equipped.map((card) => (
          <CardChip key={card.id} card={card} truncate={compact} />
        ))}
      </div>
    </div>
  );
}
