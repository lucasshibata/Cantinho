import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import type { CSSProperties } from "react";
import { ART, STACK_CHIP, frame } from "./art";
import { CardView } from "./card-view";
import { BlindMarker, DealerButton } from "./host-chips";
import { chips } from "./format";
import { DEAL_STEP_MS, REVEAL_STEP_MS } from "./host-motion";
import { Once } from "./host-once";
import { Picture } from "./look";
import { actionLabel } from "./text";
import { TurnClock } from "./turn-clock";
import type { Card, HandReveal, SeatStatus, SeatView } from "./types";

const STATUS: Record<SeatStatus, string | null> = {
  active: null,
  folded: "Desistiu",
  all_in: "All-in",
  waiting: "Próxima mão",
  sitting_out: "Fora",
  busted: "Sem fichas",
};

export interface SeatTurn {
  remainingMs: number | null;
  totalMs: number;
  turnSeq: number;
  paused: boolean;
}

export interface SeatOutcome {
  reveal: HandReveal | null;
  /** Position of the reveal, to open the hands one after the other. */
  order: number;
  mucked: boolean;
  /** Chips won; shown (with the highlight) once every hand is open. */
  won: number;
}

/** The two hole cards: face down while secret, large when public. */
function HoleCards({
  cards,
  hasCards,
  best,
  flight,
  dealDelayMs,
  flipDelayMs,
}: {
  cards: Card[] | null;
  hasCards: boolean;
  /** Winning cards; null while nobody has won. */
  best: readonly Card[] | null;
  /** Offset to the center of the table, where the deck is. */
  flight: CSSProperties;
  /** Null: no deal animation. */
  dealDelayMs: number | null;
  /** Null: no flip animation. */
  flipDelayMs: number | null;
}) {
  if (cards && cards.length > 0) {
    return (
      <>
        {cards.map((card) => (
          <Once
            key={card}
            animation={flipDelayMs === null ? null : "pk-flip"}
            delayMs={flipDelayMs ?? 0}
            className={best?.includes(card) ? "-translate-y-[0.5em]" : ""}
          >
            <CardView
              card={card}
              width="4em"
              highlight={best?.includes(card)}
              dim={best !== null && !best.includes(card)}
            />
          </Once>
        ))}
      </>
    );
  }
  if (!hasCards) return null;
  return (
    <>
      {[0, 1].map((i) => (
        <Once
          key={i}
          animation={dealDelayMs === null ? null : "pk-deal"}
          delayMs={(dealDelayMs ?? 0) + i * 9 * DEAL_STEP_MS}
          offset={flight}
          className={i === 0 ? "-rotate-6" : "rotate-6"}
        >
          <CardView card={null} width="3em" />
        </Once>
      ))}
    </>
  );
}

export function Seat({
  seat,
  dealer,
  blind,
  player,
  turn,
  outcome,
  celebrate,
  flight,
  dealDelayMs,
  animateReveal,
}: {
  seat: SeatView;
  dealer: boolean;
  blind: "SB" | "BB" | null;
  player: PublicPlayer | undefined;
  /** Only for who is on turn. */
  turn: SeatTurn | null;
  /** Only in `result`. */
  outcome: SeatOutcome | null;
  /** Every hand is open: light the winners. */
  celebrate: boolean;
  flight: CSSProperties;
  dealDelayMs: number | null;
  animateReveal: boolean;
}) {
  const reveal = outcome?.reveal ?? null;
  const cards = reveal?.cards ?? seat.cards;
  const open = cards !== null && cards.length > 0;
  const winner = celebrate && (outcome?.won ?? 0) > 0;
  const out =
    seat.status === "folded" ||
    seat.status === "waiting" ||
    seat.status === "sitting_out" ||
    seat.status === "busted";
  const status = STATUS[seat.status];
  const disconnected = player !== undefined && !player.connected;
  const last = seat.lastAction;
  const flipDelayMs = !animateReveal ? null : outcome ? outcome.order * REVEAL_STEP_MS : 0;
  const caption = winner
    ? `+${chips(outcome?.won ?? 0)}`
    : outcome?.mucked && !open
      ? "Não mostrou"
      : null;

  return (
    <div className="relative h-[10em] w-[16em]" data-seat={seat.seat}>
      <div className="absolute inset-x-0 bottom-[4.6em] flex h-[5.6em] items-end justify-center gap-[0.3em]">
        <HoleCards
          cards={cards}
          hasCards={seat.hasCards}
          best={winner && reveal && reveal.best.length > 0 ? reveal.best : null}
          flight={flight}
          dealDelayMs={dealDelayMs}
          flipDelayMs={flipDelayMs}
        />
      </div>
      {dealer && (
        <span className="absolute left-[1.2em] top-[2em]">
          <DealerButton />
        </span>
      )}
      {blind && (
        <span className="absolute right-[1.2em] top-[2em]">
          <BlindMarker blind={blind} />
        </span>
      )}
      {last && !open && !outcome && (
        <span
          key={`${last.type}-${last.amount}`}
          className={cn(
            "absolute left-1/2 z-10 -translate-x-1/2",
            seat.hasCards ? "-top-[0.4em]" : "top-[3.1em]",
          )}
        >
          {last.type === "all_in" && (
            <Picture src={ART.burst} className="absolute left-1/2 top-1/2 size-[6em] -translate-x-1/2 -translate-y-1/2 animate-pop-in" />
          )}
          <span
            className={cn(
              "relative block animate-pop-in whitespace-nowrap rounded-full px-[0.6em] text-[1.2em] leading-[1.3] ring-[0.12em] ring-ink",
              last.type === "fold"
                ? "bg-ink-3 text-white"
                : last.type === "all_in"
                  ? "bg-rose-600 text-white"
                  : "bg-white text-ink",
            )}
          >
            {actionLabel(last)}
          </span>
        </span>
      )}
      <div
        className={cn(
          "absolute inset-x-0 bottom-[1.3em] flex h-[4.2em] items-center gap-[0.5em] px-[0.6em]",
          winner
            ? "pk-win text-white"
            : turn
              ? "pk-turn text-ink"
              : "text-white",
          out && !winner && "opacity-60",
        )}
        style={frame(winner ? "green" : turn ? "turn" : "plate", "1.2em")}
      >
        {player ? (
          <InlineAvatar
            player={player}
            className={cn("text-[2.3em]", disconnected && "opacity-40 grayscale")}
          />
        ) : (
          <Icon name="exit" className="text-[2.3em]" />
        )}
        <div className="min-w-0 flex-1 leading-none">
          <div className="truncate text-[1.55em] leading-[1.1]">{player?.name ?? "Saiu"}</div>
          <div className="flex items-center gap-[0.35em] whitespace-nowrap text-[1.35em] tabular-nums">
            <Picture src={STACK_CHIP} className="size-[1em]" />
            {chips(seat.stack)}
            {disconnected && (
              <Icon
                name="plug"
                label="Sem conexão"
                className={turn ? "text-rose-700" : "text-rose-300"}
              />
            )}
            {(status || seat.away) && (
              <span
                className={cn(
                  "ml-auto rounded-full px-[0.4em] text-[0.8em]",
                  seat.status === "all_in"
                    ? "bg-rose-600 text-white"
                    : turn
                      ? "bg-ink text-white"
                      : "bg-white/20",
                )}
              >
                {seat.away && seat.status !== "folded" && seat.status !== "all_in"
                  ? "Ausente"
                  : status}
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 flex h-[1.3em] items-center justify-center">
        {turn ? (
          <TurnClock {...turn} className="mt-[0.2em] w-full px-[0.3em] text-[1.3em] text-white" />
        ) : caption ? (
          <span
            className={cn(
              "animate-pop-in whitespace-nowrap rounded-full px-[0.6em] text-[1.3em] leading-[1.15]",
              winner ? "bg-pop-yellow text-ink" : "bg-ink/85 text-white",
            )}
          >
            {caption}
          </span>
        ) : reveal?.handName && celebrate ? (
          <span className="max-w-full animate-pop-in truncate rounded-full bg-ink/85 px-[0.6em] text-[1.15em] leading-[1.2] text-white">
            {reveal.handName}
          </span>
        ) : null}
      </div>
    </div>
  );
}
