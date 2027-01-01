import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { ART, frame, teamFrame } from "./art";
import { useCountdown } from "./host-hooks";
import { TEAM_THEME } from "./host-theme";
import { Picture } from "./look";
import { teamName } from "./text";
import type { SeatInfo } from "./types";

export interface SeatClock {
  remainingMs: number | null;
  totalMs: number;
  turnSeq: number;
}

/** Time bar of who has to act; red in the last third. */
function ClockBar({ remainingMs, totalMs, turnSeq }: SeatClock) {
  const left = useCountdown(remainingMs, turnSeq);
  if (left === null) return null;
  const seconds = Math.ceil(left / 1000);
  return (
    <div
      className="absolute inset-x-[0.4em] top-full mt-[0.25em] flex items-center gap-[0.4em] rounded-full bg-ink px-[0.5em] py-[0.15em] text-white"
      role="timer"
      aria-label={`${seconds} segundos`}
    >
      <div className="h-[0.6em] flex-1 overflow-hidden rounded-full bg-white/20">
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-200 ease-linear",
            left <= totalMs / 3 ? "bg-rose-500" : "bg-pop-yellow",
          )}
          style={{ width: `${Math.min(100, (left / totalMs) * 100)}%` }}
        />
      </div>
      <span className="w-[2em] text-right text-[1.1em] tabular-nums">{seconds}</span>
    </div>
  );
}

function CardBacks({ count }: { count: number }) {
  return (
    <span className="flex gap-[0.15em]" role="img" aria-label={`${count} cartas na mão`}>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className="block h-[1.3em] w-[0.9em] rounded-[0.15em] border-[0.12em] border-[#fff4d8] bg-[#17653f]"
        />
      ))}
    </span>
  );
}

function statusText(seat: SeatInfo, connected: boolean, actionLabel: string): string | null {
  if (seat.isActing) return actionLabel;
  if (seat.gone) return "Saiu: robô joga";
  if (!connected) return "Sem conexão";
  return seat.isDealer ? "Deu as cartas" : null;
}

export function SeatCard({
  seat,
  player,
  actionLabel,
  clock,
}: {
  seat: SeatInfo;
  player: PublicPlayer | undefined;
  /** "Joga", "Responde" or "Decide", shown only on who acts. */
  actionLabel: string;
  clock: SeatClock | null;
}) {
  const connected = seat.auto || (player?.connected ?? false);
  const status = statusText(seat, connected, actionLabel);
  const theme = TEAM_THEME[seat.team];
  return (
    <div
      className={cn(
        "relative flex h-[6.2em] w-[14.5em] items-center gap-[0.5em] px-[0.8em]",
        seat.isActing ? "tr-pulse text-ink" : "text-white",
      )}
      style={seat.isActing ? frame("yellow", "1.4em") : teamFrame(seat.team, "1.2em")}
    >
      {player ? (
        <InlineAvatar
          player={player}
          className={cn("text-[2.5em]", !connected && "opacity-40 grayscale")}
        />
      ) : (
        <Icon name={seat.auto ? "robot" : "exit"} className="text-[2.6em]" />
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[1.7em]">{seat.name}</div>
        <div className="flex items-center gap-[0.3em]">
          <span
            className="whitespace-nowrap rounded-full px-[0.5em] text-[1.15em] text-white"
            style={{ background: seat.isActing ? theme.fill : "rgb(0 0 0 / 0.35)" }}
          >
            {teamName(seat.team)}
          </span>
          <CardBacks count={seat.cardCount} />
          {seat.auto && (
            <Icon name="robot" label="Jogando no automático" className="shrink-0 text-[1.1em]" />
          )}
          {!connected && <Icon name="plug" label="Sem conexão" className="text-[1.3em]" />}
        </div>
        {status && <div className="truncate text-[1.15em]">{status}</div>}
      </div>
      {seat.isDealer && (
        <span
          role="img"
          aria-label="Deu as cartas"
          className="absolute -left-[1.2em] -top-[1.4em] block"
          title="Deu as cartas"
        >
          <Picture src={ART.deck} className="h-[3.2em]" />
        </span>
      )}
      {seat.isActing && clock && <ClockBar {...clock} />}
    </div>
  );
}
