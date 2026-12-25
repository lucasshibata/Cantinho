"use client";
/** Name plate of a seat on the TV board (sizes in `cqw` of the board) and its "Fixo" cards. */
import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { cardArtUrl } from "./art";
import { getCardDef } from "./cards";
import type { Home } from "./host-layout";
import { Token } from "./token";
import type { SeatView } from "./types";

/** Life at or below this is shown in red. */
const LOW_HP = 3;

/** Name, life, fame and energy, right below the home of the miniature. */
export function SeatPlate({
  seat,
  home,
  player,
}: {
  seat: SeatView;
  home: Home;
  player: PublicPlayer | undefined;
}) {
  const out = !seat.alive || seat.removed;
  return (
    <div
      className={cn(
        "absolute flex -translate-x-1/2 flex-col items-center gap-[0.1cqw] px-[1.2cqw] py-[0.6cqw] font-black leading-tight text-white [--frame:1.9cqw]",
        out && "opacity-80",
        seat.isTurn && !out ? "rdl-plateTurn" : "rdl-plate",
      )}
      style={{
        left: `${home.plateX}%`,
        top: `${home.plateY}%`,
        width: `${home.plateWidth}%`,
        zIndex: Math.round(home.y) + 1,
      }}
    >
      <span
        className={cn(
          "flex w-full min-w-0 items-center justify-center gap-[0.5cqw] text-[1.6cqw]",
          seat.isTurn && !out && "text-amber-300",
        )}
      >
        {player && <InlineAvatar player={player} />}
        <span className="truncate">{player?.name ?? "Jogador"}</span>
        {seat.autopilot && !out && <Icon name="robot" className="shrink-0 text-violet-300" />}
      </span>
      {out ? (
        <span className="flex items-center gap-[0.5cqw] text-[1.8cqw] text-rose-300">
          <Icon name="skull" /> {seat.removed ? "saiu" : "derrotado"}
        </span>
      ) : (
        <span className="flex w-full items-center justify-around text-[2cqw] tabular-nums">
          <span className={cn("whitespace-nowrap", seat.hp <= LOW_HP && "text-rose-300")}>
            <Token kind="hp" /> {seat.hp}
          </span>
          <span className="whitespace-nowrap">
            <Token kind="fame" /> {seat.fame}
          </span>
          <span className="whitespace-nowrap">
            <Token kind="energy" /> {seat.energy}
          </span>
        </span>
      )}
    </div>
  );
}

/** The "Fixo" cards of a seat: small pictures piled at the outer side of its miniature. */
export function SeatCards({ seat, home }: { seat: SeatView; home: Home }) {
  if (seat.cardIds.length === 0) return null;
  /** Outer edge of the plate, from its own side of the board. */
  const edge = (home.left ? home.plateX : 100 - home.plateX) - home.plateWidth / 2;
  return (
    <div
      className={cn(
        "absolute flex -translate-y-full flex-col-reverse flex-wrap content-start gap-[0.3cqw] pb-[0.5cqw]",
        !home.left && "[direction:rtl]",
      )}
      style={{
        ...(home.left ? { left: `${edge}%` } : { right: `${edge}%` }),
        top: `${home.y}%`,
        height: `${home.height}%`,
        zIndex: Math.round(home.y) + 1,
      }}
    >
      {seat.cardIds.map((id, i) => (
        <img
          key={`${id}-${i}`}
          src={cardArtUrl(id)}
          alt={getCardDef(id).name}
          draggable={false}
          className="size-[2.7cqw] rounded-[0.4cqw] bg-[#d3dbe6] object-contain p-[0.15cqw] ring-[0.15cqw] ring-slate-500"
        />
      ))}
    </div>
  );
}
