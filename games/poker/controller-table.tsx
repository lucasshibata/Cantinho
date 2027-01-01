import { Icon, cn } from "@party-games/ui";
import { frame, potArt } from "./art";
import { CardView } from "./card-view";
import { chips } from "./format";
import { Picture } from "./look";
import { describeEvent } from "./text";
import { TurnClock, useCountdown } from "./turn-clock";
import type { PlayerView } from "./types";

const HEAD_BUTTON = "flex h-full min-h-12 w-12 shrink-0 touch-manipulation flex-col items-center justify-center text-sm leading-none text-white";

function statusText(view: PlayerView, meId: string, nameOf: (id: string) => string): string {
  if (view.paused) return view.paused === "tv" ? "TV desconectada" : "Partida pausada";
  if (view.turnId) return view.turnId === meId ? "Sua vez!" : `Vez de ${nameOf(view.turnId)}`;
  if (view.phase === "result") return "Fim da mão";
  if (view.phase === "waiting") return "Esperando…";
  if (view.runout) return "All-in!";
  return "Olhe para a TV";
}

/** Whose turn it is and the clock (or what just happened), plus the hand ranking and the table menu. */
export function TurnStrip({
  view,
  meId,
  nameOf,
  onRanking,
  onMenu,
}: {
  view: PlayerView;
  meId: string;
  nameOf: (id: string) => string;
  onRanking: () => void;
  onMenu: (() => void) | null;
}) {
  const mine = view.turnId === meId && !view.paused;
  const last = view.log.at(-1);
  return (
    <header className="flex shrink-0 items-stretch gap-1.5">
      <div className={cn("flex min-w-0 flex-1 flex-col justify-center px-3 py-1", mine && "text-ink")} style={frame(mine ? "turn" : "plate", "12px")}>
        <p className={cn("truncate leading-tight", mine ? "text-2xl" : "text-xl")} role="status">
          {statusText(view, meId, nameOf)}
        </p>
        {view.turnRemainingMs !== null ? (
          <TurnClock
            remainingMs={view.turnRemainingMs}
            totalMs={view.turnTotalMs}
            turnSeq={view.turnSeq}
            paused={view.paused !== null}
            onYellow={mine}
            className="h-5 text-lg"
          />
        ) : (
          <p className="h-5 truncate text-base leading-5 text-white/90">{last ? describeEvent(last.event, nameOf) : null}</p>
        )}
      </div>
      <button type="button" onClick={onRanking} aria-label="Ranking das mãos" className={HEAD_BUTTON} style={frame("dark", "10px")}>
        <Icon name="question" className="text-xl" />
        Mãos
      </button>
      {onMenu && (
        <button type="button" onClick={onMenu} className={HEAD_BUTTON} style={frame("dark", "10px")}>
          <Icon name="users" className="text-xl" />
          Mesa
        </button>
      )}
    </header>
  );
}

function Level({ view }: { view: PlayerView }) {
  const left = useCountdown(view.level?.remainingMs ?? null, view.level?.number ?? 0, view.paused !== null);
  if (!view.level || left === null) return null;
  const seconds = Math.ceil(left / 1000);
  return (
    <span className="tabular-nums">
      Nv {view.level.number} · {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  );
}

/** Pot, blinds and the community cards. */
export function Board({ view }: { view: PlayerView }) {
  const { small, big, ante } = view.blinds;
  const pot = view.result ? view.result.awards.reduce((sum, a) => sum + a.amount, 0) : view.potTotal;
  return (
    <section aria-label="Mesa" className="flex shrink-0 flex-col gap-1 [--pk-board:3.25rem] [@media(max-height:640px)]:[--pk-board:2.5rem]">
      <div className="flex items-center justify-between gap-2 px-1">
        <p className="flex shrink-0 items-center gap-1.5 text-2xl leading-tight text-pop-yellow">
          <Picture src={potArt(pot, big)} className="h-7" /> Pote {chips(pot)}
        </p>
        <div className="min-w-0 text-right text-sm leading-none text-white/90">
          <p className="truncate">
            {view.level ? "" : "Blinds "}
            {chips(small)}/{chips(big)}
            {ante > 0 && `, ante ${chips(ante)}`}
          </p>
          {(view.level || view.ending) && (
            <p className="truncate">
              <Level view={view} />
              {view.ending && <span className="text-rose-300">{view.level ? " · " : ""}Última mão</span>}
            </p>
          )}
        </div>
      </div>
      <div className="flex justify-center gap-1">
        {[0, 1, 2, 3, 4].map((i) => {
          const card = view.board[i];
          const width = "min(var(--pk-board), calc((100% - 1rem) / 5))";
          return card ? (
            <CardView key={i} card={card} width={width} />
          ) : (
            <span key={i} aria-hidden className="block shrink-0 rounded-md border-2 border-dashed border-white/30 bg-ink/50" style={{ width, aspectRatio: "5 / 7" }} />
          );
        })}
      </div>
    </section>
  );
}

/** My numbers: chips, what I have in front and what it costs to stay. */
export function MyChips({ me }: { me: NonNullable<PlayerView["me"]> }) {
  const cell = (label: string, value: number, strong = false) => (
    <div className={cn("min-w-0 px-1 py-0.5 text-center [@media(max-height:640px)]:flex [@media(max-height:640px)]:items-baseline [@media(max-height:640px)]:justify-center [@media(max-height:640px)]:gap-0.5 [@media(max-height:640px)]:px-0")} style={frame(strong ? "blue" : "plate", "10px")}>
      <dt className="truncate text-sm leading-none text-white/80 [@media(max-height:640px)]:text-xs">{label}</dt>
      <dd className="shrink-0 text-2xl leading-tight tabular-nums [@media(max-height:640px)]:text-xl">{chips(value)}</dd>
    </div>
  );
  return (
    <dl className="grid shrink-0 grid-cols-3 gap-1.5">
      {cell("Fichas", me.stack)}
      {cell("Apostado", me.bet)}
      {cell("Pagar", me.toCall, me.toCall > 0)}
    </dl>
  );
}
