import type { PublicPlayer } from "@party-games/protocol";
import { cn } from "@party-games/ui";
import { useCallback, type CSSProperties } from "react";
import { CardView } from "./card-view";
import { useTransients } from "./host-hooks";
import { manilhaOf, seatOffset } from "./host-logic";
import { SeatCard, type SeatClock } from "./host-seat";
import { tauntText } from "./text";
import type { GameEvent, HostView, TableCard, Trick } from "./types";

/* Area of the table, in stage `em`. */
export const TABLE_W = 56;
export const TABLE_H = 45;
const SEAT_Y = 18.4;
/** Wider with 6: their side seats are not at the far ends of the ellipse. */
const seatRx = (count: number) => (count === 6 ? 23.9 : 20.6);
const CARD_R = { x: 10, y: 9.4 };
const CARD_W = 6;
const TAUNT_MS = 3_000;

const at = (x: number, y: number): CSSProperties => ({
  left: `${TABLE_W / 2 + x}em`,
  top: `${TABLE_H / 2 + y}em`,
});
const CENTERED = "absolute -translate-x-1/2 -translate-y-1/2";

/** A boteco table seen from above: flat colors only. */
function Wood() {
  return (
    <div aria-hidden className="absolute inset-x-[7em] inset-y-[5.5em]">
      <div className="absolute inset-0 rounded-[50%] border-[0.4em] border-[#3b1f0e] bg-[#8a4b22] shadow-[0_0.9em_0_0_#2a1508]" />
      <div className="absolute inset-[1.6em] rounded-[50%] border-[0.3em] border-[#6d3816] bg-[#a35d2b]" />
      <div className="absolute inset-[5em] rounded-[50%] border-[0.15em] border-dashed border-[#8a4b22]" />
    </div>
  );
}

function PlayedCard({
  view,
  played,
  index,
  trick,
}: {
  view: HostView;
  played: TableCard;
  index: number;
  trick: Trick;
}) {
  const count = view.seats.length;
  const from = seatOffset(index, count, seatRx(count), SEAT_Y);
  const to = seatOffset(index, count, CARD_R.x, CARD_R.y);
  const { card } = played;
  const manilha = card ? manilhaOf(card, view.options.variant, view.manilhaRank) : null;
  const won = trick.done && trick.winnerId === played.playerId;
  const lost = trick.done && trick.winnerId !== null && !won;
  const flight = { "--dx": `${from.x - to.x}em`, "--dy": `${from.y - to.y}em` } as CSSProperties;
  return (
    <div className={cn(CENTERED, won && "z-10")} style={at(to.x, to.y)}>
      <div className="tr-fly" style={flight}>
        <div className={cn(manilha !== null && (manilha === 4 ? "tr-zap" : "tr-shake"))}>
          <div
            className={cn(
              "transition duration-500",
              won && "scale-125 drop-shadow-[0_0_0.8em_#ffd60a]",
              lost && "opacity-50",
            )}
          >
            <CardView card={card} width={`${CARD_W}em`} manilha={manilha} />
          </div>
        </div>
      </div>
      {manilha && (
        <span className="absolute -bottom-[1.1em] left-1/2 -translate-x-1/2 animate-pop-in whitespace-nowrap rounded-full bg-[#f2b01e] px-[0.6em] text-[1.2em] text-ink ring-[0.12em] ring-ink">
          {manilha === 4 ? "Zap!" : "Manilha"}
        </span>
      )}
    </div>
  );
}

function Taunts({ view }: { view: HostView }) {
  const pick = useCallback((event: GameEvent) => {
    if (event.type !== "taunt") return null;
    const text = tauntText(event.tauntId);
    return text ? { slot: event.playerId, value: text } : null;
  }, []);
  const taunts = useTransients(view.log, pick, TAUNT_MS);
  return (
    <>
      {view.seats.map((seat, i) => {
        const taunt = taunts.get(seat.playerId);
        if (!taunt) return null;
        const spot = seatOffset(i, view.seats.length, seatRx(view.seats.length), SEAT_Y);
        // Towards the middle: below the top seats, above the others.
        const y = spot.y + (spot.y < -1 ? 6 : -5.4);
        return (
          <div
            key={seat.playerId}
            className={cn(CENTERED, "z-30")}
            style={at(spot.x * 0.92, y)}
            role="status"
          >
            <div
              key={taunt.key}
              className="w-max max-w-[15em] animate-pop-in rounded-[1em] border-[0.25em] border-ink bg-white px-[0.8em] py-[0.3em] text-center text-ink"
            >
              <span className="text-[1.6em]">{taunt.value}</span>
            </div>
          </div>
        );
      })}
    </>
  );
}

function actionLabel(view: HostView): string {
  if (view.phase === "decision") return "Decidindo…";
  return view.pending ? "Respondendo…" : "É a vez!";
}

export function Table({ view, byId }: { view: HostView; byId: ReadonlyMap<string, PublicPlayer> }) {
  const trick = view.tricks.at(-1);
  const clock: SeatClock | null =
    view.options.turnMs === null || view.paused
      ? null
      : { remainingMs: view.turnRemainingMs, totalMs: view.options.turnMs, turnSeq: view.turnSeq };
  return (
    <div className="absolute inset-0">
      <Wood />
      <div className={cn(CENTERED, "text-center text-[#fff4d8]")} style={at(0, 0)}>
        <div className="text-[1.4em]">Vale</div>
        <div key={view.value} className="animate-pop-in text-[4em] leading-none tabular-nums">
          {view.value}
        </div>
      </div>
      {view.seats.map((seat, i) => {
        const spot = seatOffset(i, view.seats.length, seatRx(view.seats.length), SEAT_Y);
        return (
          <div
            key={seat.playerId}
            className={cn(CENTERED, seat.isActing && "z-20")}
            style={at(spot.x, spot.y)}
          >
            <SeatCard
              seat={seat}
              player={byId.get(seat.playerId)}
              actionLabel={actionLabel(view)}
              clock={clock}
            />
          </div>
        );
      })}
      {trick?.cards.map((played) => (
        <PlayedCard
          key={`${view.hand}-${view.tricks.length}-${played.playerId}`}
          view={view}
          trick={trick}
          played={played}
          index={view.seats.findIndex((s) => s.playerId === played.playerId)}
        />
      ))}
      {trick?.done && trick.winnerTeam === null && (
        <span
          className={cn(
            CENTERED,
            "z-10 animate-pop-in rounded-full bg-ink px-[1em] py-[0.2em] ring-[0.2em] ring-white",
          )}
          style={at(0, 0)}
        >
          <span className="text-[2.2em]">Empatou!</span>
        </span>
      )}
      <Taunts view={view} />
    </div>
  );
}
