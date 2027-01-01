import type { PublicPlayer } from "@party-games/protocol";
import { cn } from "@party-games/ui";
import { frame, potArt } from "./art";
import { CardView } from "./card-view";
import { chips } from "./format";
import { FLIP_STEP_MS } from "./host-motion";
import { Once } from "./host-once";
import { potName, showcase } from "./host-summary";
import { Picture } from "./look";
import { describeEvent, joinNames } from "./text";
import type { HostView } from "./types";

type ById = ReadonlyMap<string, PublicPlayer>;

const MAX_POT_LINES = 3;

/** Vertical position (em of the arena) of a centered block. */
const at = (y: number) => ({ top: `${y}em` });
const BLOCK = "absolute left-1/2 -translate-x-1/2 -translate-y-1/2";

function Pots({ view }: { view: HostView }) {
  if (view.potTotal === 0) return null;
  return (
    <>
      <div className={cn(BLOCK, "whitespace-nowrap")} style={at(18.8)}>
        <span className="flex items-center gap-[0.3em] rounded-full bg-ink/80 pl-[0.3em] pr-[0.8em] text-[2.3em] leading-[1.2] tabular-nums">
          <Picture src={potArt(view.potTotal, view.blinds.big)} className="-my-[0.5em] h-[1.9em]" />
          Pote <span className="text-pop-yellow">{chips(view.potTotal)}</span>
        </span>
      </div>
      {view.pots.length > 1 && (
        <ul
          className={cn(BLOCK, "flex w-max max-w-[44em] justify-center gap-[0.3em]")}
          style={at(30)}
        >
          {view.pots.map((pot, i) => (
            <li
              key={i}
              className="whitespace-nowrap rounded-full bg-ink/80 px-[0.6em] text-[1.15em] tabular-nums"
            >
              {potName(i)} {chips(pot.amount)}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Board({
  view,
  lit,
  seen,
}: {
  view: HostView;
  lit: ReadonlySet<string> | null;
  seen: (index: number) => boolean;
}) {
  return (
    <div className={cn(BLOCK, "flex gap-[0.6em]")} style={at(24.8)}>
      {Array.from({ length: 5 }, (_, i) => {
        const card = view.board[i];
        if (!card)
          return (
            <span
              key={`empty-${i}`}
              className="block h-[7.84em] w-[5.6em] rounded-[0.5em] border-[0.15em] border-dashed border-white/35"
            />
          );
        return (
          <Once
            key={`${view.handNo}-${card}`}
            animation={seen(i) ? null : view.runout ? "pk-flip-slow" : "pk-flip"}
            // The three cards of the flop turn one after the other.
            delayMs={i < 3 ? i * FLIP_STEP_MS : 0}
            className={cn(
              "transition-transform duration-300",
              lit?.has(card) && "-translate-y-[0.7em]",
            )}
          >
            <CardView
              card={card}
              width="5.6em"
              highlight={lit?.has(card)}
              dim={lit !== null && !lit.has(card)}
            />
          </Once>
        );
      })}
    </div>
  );
}

/** The last thing that happened. */
function Log({ view, byId }: { view: HostView; byId: ById }) {
  const nameOf = (id: string) => byId.get(id)?.name ?? "Jogador";
  const line = view.log
    .flatMap(({ seq, event }) => {
      const text = describeEvent(event, nameOf);
      return text ? [{ seq, text }] : [];
    })
    .at(-1);
  if (!line) return null;
  return (
    <div
      className={cn(BLOCK, "flex w-[26em] justify-center")}
      style={at(view.pots.length > 1 ? 32.2 : 31)}
      aria-live="polite"
    >
      <p
        key={line.seq}
        className="max-w-full animate-pop-in truncate rounded-full bg-ink/85 px-[0.8em] text-[1.35em]"
      >
        {line.text}
      </p>
    </div>
  );
}

/** Who took each pot, and with which hand. */
function Winners({ view, byId }: { view: HostView; byId: ById }) {
  const { result } = view;
  if (!result) return null;
  const nameOf = (id: string) => byId.get(id)?.name ?? "Jogador";
  const { handName, playerIds } = showcase(result);
  const several = result.awards.length > 1;
  const title = result.uncontested ? "Todos desistiram" : (handName ?? "Fim da mão");
  return (
    <>
      <div className={cn(BLOCK, "w-max max-w-[50em]")} style={at(18)}>
        <h2 className="block animate-pop-in truncate px-[0.9em] text-[2.6em] leading-[1.45] text-pop-yellow" style={frame("title", "0.55em")}>
          {title}
        </h2>
      </div>
      <ul
        className={cn(BLOCK, "flex w-[26em] flex-col items-center gap-[0.2em]")}
        style={at(32.8)}
        aria-live="polite"
      >
        {!several ? (
          <li className="max-w-full animate-pop-in rounded-[0.7em] bg-ink/90 px-[0.8em] py-[0.1em] text-center text-[1.6em] leading-[1.15]">
            {joinNames(playerIds.map(nameOf))} {playerIds.length > 1 ? "dividem" : "leva"}{" "}
            <span className="whitespace-nowrap text-pop-yellow">
              {chips(result.awards[0]?.amount ?? 0)}
            </span>
          </li>
        ) : (
          // What each one got is on the seats: here only the first pots fit.
          result.awards.slice(0, MAX_POT_LINES).map((award, i) => (
            <li
              key={award.pot}
              className="flex max-w-full animate-pop-in gap-[0.35em] whitespace-nowrap rounded-full bg-ink/90 px-[0.8em] text-[1.15em]"
            >
              <span>
                {potName(award.pot)} <span className="text-pop-yellow">{chips(award.amount)}</span>:
              </span>
              <span className="truncate">
                {joinNames(award.winners.map((w) => nameOf(w.playerId)))}
              </span>
              {i === MAX_POT_LINES - 1 && result.awards.length > MAX_POT_LINES && (
                <span>(+{result.awards.length - MAX_POT_LINES} potes)</span>
              )}
            </li>
          ))
        )}
      </ul>
    </>
  );
}

export function Center({
  view,
  byId,
  celebrate,
  lit,
  seen,
}: {
  view: HostView;
  byId: ById;
  celebrate: boolean;
  lit: ReadonlySet<string> | null;
  seen: (index: number) => boolean;
}) {
  const result = view.phase === "result";
  return (
    <>
      {!result && <Pots view={view} />}
      <Board view={view} lit={lit} seen={seen} />
      {result && celebrate && <Winners view={view} byId={byId} />}
      {view.runout && view.phase === "hand" ? (
        <div className={BLOCK} style={at(32.4)}>
          <p className="pk-tense whitespace-nowrap rounded-full bg-rose-600 px-[0.9em] text-[2em] ring-[0.1em] ring-white">
            All-in! Virando as cartas
          </p>
        </div>
      ) : (
        !(result && celebrate) && <Log view={view} byId={byId} />
      )}
    </>
  );
}
