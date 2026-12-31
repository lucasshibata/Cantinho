import type { PublicPlayer } from "@party-games/protocol";
import type { CSSProperties } from "react";
import { chips } from "./format";
import { Center } from "./host-center";
import { ChipAmount, DealerButton } from "./host-chips";
import {
  CENTER,
  MARK_ORBIT,
  SEAT_ORBIT,
  angleOfSeat,
  betSpot,
  dealOrder,
  seatAngles,
  spotAt,
  type Spot,
} from "./host-layout";
import {
  DEAL_STEP_MS,
  REVEAL_STEP_MS,
  useAfter,
  useSweeps,
  type useFirstSeen,
} from "./host-motion";
import { Seat } from "./host-seat";
import { gains, showcase, winnerIds } from "./host-summary";
import { useCountdown } from "./turn-clock";
import type { HostView } from "./types";

type ById = ReadonlyMap<string, PublicPlayer>;

const place = ({ x, y }: Spot): CSSProperties => ({ left: `${x}em`, top: `${y}em` });
/** Offset of a flight from `from` to `to`, read by the keyframes. */
const offset = (from: Spot, to: Spot, scale = 1): CSSProperties =>
  ({
    "--dx": `${(to.x - from.x) / scale}em`,
    "--dy": `${(to.y - from.y) / scale}em`,
  }) as CSSProperties;
const CENTERED = "absolute -translate-x-1/2 -translate-y-1/2";

function clock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function Header({ view }: { view: HostView }) {
  const paused = view.paused !== null;
  const level = useCountdown(view.level?.remainingMs ?? null, view.level?.number ?? 0, paused);
  const next = useCountdown(view.nextHandInMs, view.handNo, paused);
  const { small, big, ante } = view.blinds;
  return (
    <div className="absolute inset-x-0 top-0 flex h-[3em] items-start justify-between gap-[1em]">
      <div className="flex items-center gap-[0.5em] whitespace-nowrap text-[1.5em]">
        <span className="rounded-full bg-ink/85 px-[0.7em]">
          {view.level ? "Torneio" : "Cash"} · Mão {view.handNo}
        </span>
        {view.ending && (
          <span className="animate-pop-in rounded-full bg-rose-600 px-[0.7em]">Última mão</span>
        )}
      </div>
      <div className="absolute left-1/2 top-0 -translate-x-1/2 whitespace-nowrap">
        <p className="rounded-full bg-ink/85 px-[0.7em] text-[1.5em] tabular-nums">
          Blinds{" "}
          <span className="text-pop-yellow">
            {chips(small)}/{chips(big)}
          </span>
          {ante > 0 && <> · ante {chips(ante)}</>}
        </p>
      </div>
      <div className="flex flex-col items-end gap-[0.2em] whitespace-nowrap">
        {view.level && level !== null && (
          <p className="rounded-full bg-ink/85 px-[0.7em] text-[1.5em] tabular-nums">
            Nível {view.level.number} ·{" "}
            {level > 0 ? <span className="text-pop-cyan">{clock(level)}</span> : "sobe já"}
          </p>
        )}
        {view.level && (
          <p className="rounded-full bg-ink/85 px-[0.7em] text-[1.15em] tabular-nums">
            Depois {chips(view.level.next.small)}/{chips(view.level.next.big)}
            {view.level.next.ante > 0 && <> · ante {chips(view.level.next.ante)}</>}
          </p>
        )}
        {view.phase === "result" && next !== null && (
          <p className="rounded-full bg-ink/85 px-[0.7em] text-[1.35em] tabular-nums">
            {view.ending ? "Fim" : "Próxima mão"} em {Math.ceil(next / 1000)}
          </p>
        )}
      </div>
    </div>
  );
}

export function Table({
  view,
  byId,
  seen,
}: {
  view: HostView;
  byId: ById;
  seen: ReturnType<typeof useFirstSeen>;
}) {
  const occupied = view.seats.map((s) => s.seat);
  const angles = seatAngles(occupied);
  const spot = (seat: number, orbit: { rx: number; ry: number } = SEAT_ORBIT): Spot =>
    spotAt(angleOfSeat(seat, angles) ?? 90, orbit);
  const emptyButton =
    view.buttonSeat !== null && !occupied.includes(view.buttonSeat) ? view.buttonSeat : null;
  const order = dealOrder(occupied, view.buttonSeat);
  const sweeps = useSweeps(view);

  const result = view.phase === "result" ? view.result : null;
  const winners = result ? winnerIds(result) : new Set<string>();
  const won = result ? gains(result) : new Map<string, number>();
  const settled = seen("result");
  const celebrate = useAfter(
    result && !result.uncontested ? result.reveals.length * REVEAL_STEP_MS + 400 : 200,
    `${view.handNo}-${view.phase}`,
    settled,
  );
  const lit = result && celebrate && !result.uncontested ? showcase(result).cards : null;
  const potSpot: Spot = { x: CENTER.x, y: 19 };

  return (
    <>
      <div className="absolute left-[8em] top-[7.5em] h-[36em] w-[70em] rounded-[50%] bg-[#4a2a17] ring-[0.3em] ring-ink">
        <div className="absolute inset-[1.6em] rounded-[50%] bg-[#0f6b45] ring-[0.3em] ring-[#2a160b]">
          <div className="absolute inset-[3em] rounded-[50%] border-[0.2em] border-white/15" />
        </div>
      </div>
      <Header view={view} />
      <Center
        view={view}
        byId={byId}
        celebrate={celebrate}
        lit={lit && lit.size > 0 ? lit : null}
        seen={(i) => seen("board", i)}
      />

      {view.seats.map((seat) => {
        const where = spot(seat.seat, SEAT_ORBIT);
        const revealIndex = result?.reveals.findIndex((r) => r.playerId === seat.playerId) ?? -1;
        return (
          <div key={seat.playerId} className={CENTERED} style={place(where)}>
            <Seat
              key={view.handNo}
              seat={seat}
              dealer={view.buttonSeat === seat.seat}
              blind={
                view.smallBlindSeat === seat.seat
                  ? "SB"
                  : view.bigBlindSeat === seat.seat
                    ? "BB"
                    : null
              }
              player={byId.get(seat.playerId)}
              turn={
                view.phase === "hand" && view.turnId === seat.playerId
                  ? {
                      remainingMs: view.turnRemainingMs,
                      totalMs: view.turnTotalMs,
                      turnSeq: view.turnSeq,
                      paused: view.paused !== null,
                    }
                  : null
              }
              outcome={
                result
                  ? {
                      reveal: result.reveals[revealIndex] ?? null,
                      order: Math.max(0, revealIndex),
                      mucked: result.muckedIds.includes(seat.playerId),
                      won: winners.has(seat.playerId) ? (won.get(seat.playerId) ?? 0) : 0,
                    }
                  : null
              }
              celebrate={celebrate}
              // The cards sit about 2em above the middle of the seat box.
              flight={offset({ x: where.x, y: where.y - 2 }, CENTER)}
              dealDelayMs={seen("deal") ? null : order.indexOf(seat.seat) * DEAL_STEP_MS}
              // In a runout the hands opened before the result: they do not flip again.
              animateReveal={!settled && !(result && view.runout)}
            />
          </div>
        );
      })}

      {view.seats.map((seat) =>
        seat.bet > 0 ? (
          <div
            key={`bet-${seat.seat}`}
            className={CENTERED}
            style={place(betSpot(spot(seat.seat)))}
          >
            <span key={seat.bet} className="block animate-pop-in text-[1.4em]">
              <ChipAmount amount={seat.bet} />
            </span>
          </div>
        ) : null,
      )}

      {emptyButton !== null && (
        <div className={CENTERED} style={place(spot(emptyButton, MARK_ORBIT))}>
          <DealerButton />
        </div>
      )}

      {sweeps.map((sweep) => {
        const from = betSpot(spot(sweep.seat));
        return (
          <span
            key={sweep.id}
            aria-hidden
            className="pk-sweep absolute z-10 text-[1.4em]"
            style={{
              left: `${from.x / 1.4}em`,
              top: `${from.y / 1.4}em`,
              ...offset(from, potSpot, 1.4),
            }}
          >
            <ChipAmount amount={sweep.amount} />
          </span>
        );
      })}
      {result &&
        celebrate &&
        !settled &&
        view.seats
          .filter((s) => winners.has(s.playerId))
          .map((s) => (
            <span
              key={`pot-${view.handNo}-${s.seat}`}
              aria-hidden
              className="pk-sweep absolute z-10 text-[1.6em]"
              style={{
                left: `${potSpot.x / 1.6}em`,
                top: `${potSpot.y / 1.6}em`,
                ...offset(potSpot, spot(s.seat, SEAT_ORBIT), 1.6),
              }}
            >
              <ChipAmount amount={won.get(s.playerId) ?? 0} />
            </span>
          ))}
    </>
  );
}
