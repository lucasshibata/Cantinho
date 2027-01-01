import { cn } from "@party-games/ui";
import { beanArt, frame, teamFrame } from "./art";
import { CardView, SuitIcon } from "./card-view";
import { DECK_LABEL, FIXED_MANILHAS, MANILHA_SUITS, TARGET, VARIANT_RULES } from "./constants";
import { TEAM_THEME } from "./host-theme";
import { Picture } from "./look";
import { describeEvent, teamName, turnLimitText } from "./text";
import { RANKS, SUITS, type Card, type HostView, type Team } from "./types";

const PANEL = "px-[1.2em] py-[1em]";
const BOARD = frame("board", "1.3em");

function TeamScore({ view, team }: { view: HostView; team: Team }) {
  const points = view.points[team];
  const names = view.seats.filter((s) => s.team === team).map((s) => s.name);
  return (
    <div className="px-[0.9em] py-[0.8em]" style={BOARD}>
      <div className="flex items-center justify-between px-[0.8em] py-[0.2em]" style={teamFrame(team, "0.9em")}>
        <span className="text-[2em]">
          {teamName(team)}
        </span>
        <span key={points} className="animate-pop-in text-[4em] leading-none tabular-nums">
          {points}
        </span>
      </div>
      <ul className="mt-[0.2em] px-[0.3em]">
        {names.map((name, i) => (
          <li key={i} className="truncate text-[1.25em]">
            {name}
          </li>
        ))}
      </ul>
      <div className="mt-[0.4em] grid grid-cols-6 gap-[0.2em] px-[0.3em]" aria-hidden>
        {Array.from({ length: TARGET }, (_, i) => (
          <Picture key={i} src={beanArt(team)} className={cn("h-[1.9em] w-full", i >= points && "opacity-20 grayscale")} />
        ))}
      </div>
    </div>
  );
}

export function ScorePanel({ view }: { view: HostView }) {
  const { variant } = view.options;
  return (
    <aside className="flex h-full flex-col justify-center gap-[1em]">
      <div className="rounded-[1em] bg-ink/75 py-[0.4em] text-center">
        <div className="text-[1.6em]">Truco</div>
        <div className="title-pop text-[2em]">{variant}</div>
      </div>
      <TeamScore view={view} team={0} />
      <TeamScore view={view} team={1} />
      <div className={cn(PANEL, "text-center")} style={BOARD}>
        <div className="text-[2.6em] text-pop-yellow">A mão vale {view.value}</div>
        <div className="text-[1.3em]">
          Mão {view.hand} · vai até {TARGET}
        </div>
        <div className="text-[1.3em]">{DECK_LABEL[view.options.deck]}</div>
        <div className="text-[1.15em] text-white/80">{turnLimitText(view.options.turnMs)}</div>
      </div>
    </aside>
  );
}

function cardFromId(id: string): Card {
  const [rank, suit] = id.split("-");
  return {
    id,
    rank: RANKS.find((r) => r === rank) ?? "4",
    suit: SUITS.find((s) => s === suit) ?? "clubs",
  };
}

function Manilhas({ view }: { view: HostView }) {
  if (view.options.variant === "mineiro") {
    return (
      <div className={cn(PANEL, "text-center")} style={BOARD}>
        <div className="text-[1.6em]">Manilhas fixas</div>
        <div className="my-[0.4em] flex justify-center gap-[0.5em]">
          {FIXED_MANILHAS.map((id, i) => (
            <CardView key={id} card={cardFromId(id)} width="3.9em" manilha={i + 1} />
          ))}
        </div>
        <div className="text-[1.2em] text-white/85">da mais fraca à mais forte →</div>
      </div>
    );
  }
  return (
    <div className={cn(PANEL, "flex items-center justify-center gap-[0.9em]")} style={BOARD}>
      <div className="flex flex-col items-center gap-[0.3em]">
        {view.vira ? (
          <CardView key={view.vira.id} card={view.vira} width="6em" className="animate-pop-in" />
        ) : (
          <CardView card={null} width="6em" />
        )}
        <span className="text-[1.4em]">Vira</span>
      </div>
      <div className="text-center">
        <div className="text-[1.4em]">Manilha</div>
        <div className="text-[5em] leading-none text-pop-yellow">{view.manilhaRank ?? "?"}</div>
        <div
          className="flex items-center justify-center gap-[0.3em] rounded-[0.5em] bg-[#fff4d8] px-[0.5em] py-[0.3em]"
          aria-label="Da mais fraca à mais forte: ouros, espadas, copas, paus"
        >
          {MANILHA_SUITS.map((suit) => (
            <SuitIcon key={suit} suit={suit} className="size-[1.5em]" />
          ))}
        </div>
        <div className="text-[1.1em] text-white/85">fraca → zap</div>
      </div>
    </div>
  );
}

function TrickMarks({ view }: { view: HostView }) {
  return (
    <div className={cn(PANEL, "text-center")} style={BOARD}>
      <div className="text-[1.4em]">Vazas</div>
      <ol className="mt-[0.3em] grid grid-cols-3 gap-[0.5em]">
        {[0, 1, 2].map((i) => {
          const trick = view.tricks[i];
          const team = trick?.done ? trick.winnerTeam : null;
          return (
            <li
              key={i}
              className="rounded-[0.5em] border-[0.2em] border-white/30 py-[0.3em]"
              style={
                team === null
                  ? undefined
                  : { background: TEAM_THEME[team].fill, borderColor: "#fff" }
              }
            >
              <span className="text-[1.3em]">
                {trick?.done ? (team === null ? "Empate" : teamName(team)) : `${i + 1}ª`}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function History({ view }: { view: HostView }) {
  const nameOf = (id: string) => view.seats.find((s) => s.playerId === id)?.name ?? "Alguém";
  const lines = view.log.flatMap(({ seq, event }) => {
    const text = describeEvent(event, nameOf);
    return text ? [{ seq, text }] : [];
  });
  return (
    <ul className="flex flex-col gap-[0.25em]" aria-live="polite">
      {lines.slice(-4).map((line, i, all) => (
        <li
          key={line.seq}
          className={cn(
            "truncate rounded-full bg-ink-2/80 px-[1em] py-[0.15em]",
            i < all.length - 1 && "opacity-70",
          )}
        >
          <span className="text-[1.25em]">{line.text}</span>
        </li>
      ))}
    </ul>
  );
}

export function InfoPanel({ view }: { view: HostView }) {
  return (
    <aside className="flex h-full flex-col justify-center gap-[1em]">
      <Manilhas view={view} />
      <TrickMarks view={view} />
      <History view={view} />
    </aside>
  );
}

/** Short strip over the table during the 11/10 hands. */
export function specialRibbon(view: HostView): string | null {
  if (view.handKind === "normal") return null;
  const { specialAt, specialLabel, specialValue } = VARIANT_RULES[view.options.variant];
  if (view.handKind === "eleven") return `${specialLabel} · vale ${view.value} · sem truco`;
  if (view.options.variant === "paulista")
    return `${specialAt} a ${specialAt}, no escuro! Quem levar, leva a partida`;
  return `${specialAt} a ${specialAt} · vale ${specialValue} · sem truco`;
}
