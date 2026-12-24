"use client";

import type { CSSProperties } from "react";
import type { PublicPlayer } from "@party-games/protocol";
import { BigButton, Icon, InlineAvatar, PlayerAvatar, cn } from "@party-games/ui";
import { stageName } from "./bracket";
import type { BracketMatch } from "./bracket";
import type { HostView } from "./types";
import { useCountdown } from "./use-countdown";

type ById = Map<string, PublicPlayer>;

function Side({ id, match, slot, byId }: { id: string | null; match: BracketMatch; slot: 0 | 1; byId: ById }) {
  const player = id ? byId.get(id) : undefined;
  const lost = match.winnerId !== null && match.winnerId !== id;
  return (
    <div className={cn("flex h-[var(--row)] items-center gap-2 px-3 text-lg font-bold", lost && "opacity-50")}>
      {player ? (
        <>
          <InlineAvatar player={player} />
          <span className={cn("min-w-0 flex-1 truncate", lost && "line-through")}>{player.name}</span>
        </>
      ) : (
        <span className="flex-1 text-white/70">{id ? "Saiu da sala" : "A definir"}</span>
      )}
      {match.score && <span className="font-black tabular-nums">{match.score[slot]}</span>}
      {match.winnerId !== null && !lost && <Icon name="check" className="text-emerald-300" />}
    </div>
  );
}

/** The whole bracket: one column per stage, the current fight highlighted. */
export function BracketBoard({ view, byId }: { view: HostView; byId: ById }) {
  const { bracket, current } = view;
  if (!bracket) return null;
  return (
    // Thinner rows with 9+ players (8 fights in the first column), so it all fits the TV.
    <div
      className="flex w-full max-w-7xl justify-center gap-6"
      style={{ "--row": (bracket[0]?.length ?? 0) > 4 ? "1.75rem" : "2.25rem" } as CSSProperties}
    >
      {bracket.map((matches, round) => (
        <section key={round} className="flex min-w-0 max-w-sm flex-1 flex-col gap-2">
          <h3 className="text-center text-xl font-black text-amber-300">
            {stageName(round, bracket.length)}
          </h3>
          <ol className="flex flex-1 flex-col justify-around gap-1.5">
            {matches.map((match, index) => {
              const isNow = current?.round === round && current.index === index;
              return (
                <li
                  key={index}
                  className={cn(
                    "divide-y divide-white/20 overflow-hidden rounded-xl text-white",
                    isNow ? "bg-violet-700 ring-4 ring-amber-300" : "bg-ink-2/90 ring-1 ring-white/25",
                  )}
                >
                  <Side id={match.a} match={match} slot={0} byId={byId} />
                  {match.bye ? (
                    <div className="flex h-[var(--row)] items-center px-3 text-base font-bold text-white/80">
                      Passa direto
                    </div>
                  ) : (
                    <Side id={match.b} match={match} slot={1} byId={byId} />
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

/** Spectators who bet on this fighter. */
export function Backers({ view, targetId, byId }: { view: HostView; targetId: string; byId: ById }) {
  const backers = view.guesses.flatMap((g) => (g.targetId === targetId ? (byId.get(g.playerId) ?? []) : []));
  if (backers.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1 text-lg font-bold text-white/85">
      <Icon name="target" /> Palpites:
      {backers.map((p) => (
        <InlineAvatar key={p.id} player={p} />
      ))}
    </span>
  );
}

function LastFight({ view, byId }: { view: HostView; byId: ById }) {
  const last = view.lastFight;
  if (!last) return <>Chaves sorteadas!</>;
  const name = byId.get(last.winnerId)?.name ?? "Ninguém";
  return last.score ? (
    <>
      {name} venceu por {last.score[0]} a {last.score[1]} e avança!
    </>
  ) : (
    <>{name} avança: o adversário saiu da sala.</>
  );
}

/** Between fights: who advanced, the bracket and the next fight. */
export function BracketScreen({ view, byId, onNext }: { view: HostView; byId: ById; onNext(): void }) {
  const left = useCountdown(view.remainingMs, view.fight);
  const [a, b] = view.players;
  const stage = view.current && view.bracket ? stageName(view.current.round, view.bracket.length) : "";
  const fighter = (id: string) => {
    const player = byId.get(id);
    return (
      <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
        {player && <PlayerAvatar player={player} size="md" />}
        <span className="max-w-full truncate text-3xl font-black text-white">{player?.name}</span>
        <span className="min-h-7">
          <Backers view={view} targetId={id} byId={byId} />
        </span>
      </div>
    );
  };
  return (
    <>
      <h1 className="text-balance text-center text-4xl font-black text-amber-300">
        <LastFight view={view} byId={byId} />
      </h1>
      {a && b && (
        <div className="flex w-full max-w-5xl items-center gap-6 rounded-3xl bg-ink-2/85 px-6 py-4">
          {fighter(a.playerId)}
          <div className="flex w-72 shrink-0 flex-col items-center gap-2 text-center">
            <span className="text-2xl font-black text-white">{stage}</span>
            <span className="text-lg font-bold text-white/85">Melhor de {view.bestOf}</span>
            <BigButton className="min-h-12! py-2!" onClick={onNext}>
              Lutar!{left !== null && ` (${Math.ceil(left / 1000)})`}
            </BigButton>
          </div>
          {fighter(b.playerId)}
        </div>
      )}
      <BracketBoard view={view} byId={byId} />
    </>
  );
}
