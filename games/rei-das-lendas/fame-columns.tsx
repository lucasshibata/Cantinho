"use client";
/**
 * The race to `WIN_FAME`: one standing marble column per player that fills up with the color of
 * the player. Everything is in `em`, so the TV (rem) and the tutorial (cqw) set the size with
 * the font size of the parent.
 */
import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { WIN_FAME } from "./constants";
import { fameFill, isNearWin } from "./fame-race";
import { Token } from "./token";
import type { HostView } from "./types";

const MARKS = [0.25, 0.5, 0.75];

/** Slab of marble: the capital and the base of a column. */
function Slab({ wide = false, gold }: { wide?: boolean; gold: boolean }) {
  return (
    <span
      className={cn(
        "block h-[0.34em] rounded-[0.1em] border-[0.07em] border-[#3a2412] transition-colors duration-700",
        gold ? "bg-amber-300" : "bg-[#ece7dc]",
      )}
      style={{ width: wide ? "1.75em" : "1.45em" }}
    />
  );
}

export function FameColumn({
  fame,
  color,
  height,
  out = false,
  children,
}: {
  fame: number;
  color: string;
  /** CSS length of the shaft. */
  height: string;
  /** Knocked out or gone: the column loses its color. */
  out?: boolean;
  /** Who it is, under the base. */
  children: ReactNode;
}) {
  const near = !out && isNearWin(fame);
  return (
    <div className={cn("flex flex-col items-center", out && "opacity-60 grayscale")}>
      <span
        className={cn(
          "pb-[0.15em] text-[1.15em] leading-none tabular-nums [text-shadow:0_0.08em_0_#0b0618]",
          near ? "text-amber-300" : "text-white",
        )}
      >
        {fame}
      </span>
      <Slab wide gold={near} />
      <Slab gold={near} />
      <span
        className="relative block w-[1.2em] overflow-hidden border-x-[0.12em] border-[#ece7dc] bg-[#141b26]"
        style={{ height }}
      >
        <span
          className="absolute inset-x-0 bottom-0 block border-t-[0.12em] border-white/85 transition-[height] duration-1000 ease-out"
          style={{ height: `${fameFill(fame) * 100}%`, backgroundColor: color }}
        >
          {/* Flute of the column: a flat lighter stripe. */}
          <span className="absolute inset-y-0 left-[18%] block w-[16%] bg-white/35" />
        </span>
        {MARKS.map((mark) => (
          <span
            key={mark}
            className="absolute inset-x-0 block h-[0.06em] bg-white/45"
            style={{ bottom: `${mark * 100}%` }}
          />
        ))}
      </span>
      <Slab gold={near} />
      <Slab wide gold={near} />
      <span className="grid h-[1.9em] place-items-center pt-[0.2em]">{children}</span>
    </div>
  );
}

/** "20" and the fame token: the goal, over the columns. */
export function FameGoal() {
  return (
    <span className="flex items-center justify-center gap-[0.25em] whitespace-nowrap leading-none text-amber-300">
      <Token kind="fame" /> {WIN_FAME}
    </span>
  );
}

/**
 * Left side of the TV, centered with the board (the bottom margin is the line under it: turn and
 * feed). Seat order, so a column never
 * changes places.
 */
export function FameRace({
  view,
  byId,
}: {
  view: HostView;
  byId: Map<string, PublicPlayer>;
}) {
  const many = view.seats.length > 4;
  return (
    <aside
      className="rdl-plate relative flex mb-[4.1rem] shrink-0 flex-col items-center gap-[0.7rem] self-center px-[1.25rem] py-[1.2rem] [--frame:1.5rem]"
      aria-label={`Fama: vence quem chegar a ${WIN_FAME}`}
    >
      <div className="text-[1.5rem]">
        <FameGoal />
      </div>
      <ul
        className={cn("flex", many ? "gap-[0.1rem] text-[1.05rem]" : "gap-[0.35rem] text-[1.3rem]")}
      >
        {view.seats.map((seat) => {
          const player = byId.get(seat.playerId);
          const out = !seat.alive || seat.removed;
          return (
            <li key={seat.playerId} aria-label={`${player?.name ?? "Jogador"}: ${seat.fame}`}>
              <FameColumn
                fame={seat.fame}
                color={player?.color ?? "#888"}
                height="min(19rem, 38vh)"
                out={out}
              >
                {out ? (
                  <Icon name="skull" className="text-[1.3em] text-white" />
                ) : (
                  player && (
                    <span className="text-[1.25em] leading-none">
                      <InlineAvatar player={player} />
                    </span>
                  )
                )}
              </FameColumn>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
