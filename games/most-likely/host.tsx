"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { PlayerAvatar, cn, playClip, usePreloadClips } from "@party-games/ui";
import { useEffect, useRef } from "react";
import {
  ART,
  DECK_EMBLEM,
  DECK_POSE,
  HOST_ART,
  HURRY_MS,
  MOOD_POSE,
  promptSize,
  revealMood,
  votingPose,
  type RevealMood,
} from "./art";
import { DECKS, DECK_IDS } from "./decks";
import type { DeckId } from "./decks";
import {
  Art,
  DECK_FRAME,
  Mascot,
  MostLikelyStyles,
  Ribbon,
  StageBackdrop,
  TimeTube,
  usePreloadArt,
} from "./look";
import { SOUNDS, SOUND_URLS, soundsFor } from "./sounds";
import type { FinalEntry, GameTitle, HostView, Input, RevealEntry } from "./types";
import { useCountdown, useGrown } from "./use-countdown";

type Players = readonly PublicPlayer[];
type ViewOf<P extends HostView["phase"]> = Extract<HostView, { phase: P }>;

function nameOf(players: Players, id: string): string {
  return players.find((p) => p.id === id)?.name ?? "?";
}

/** Com muita gente as linhas encolhem, para caber até 12 sem rolagem. */
function rowSize(count: number): { height: string; compact: boolean } {
  if (count <= 6) return { height: "5rem", compact: false };
  return count <= 8 ? { height: "4.1rem", compact: false } : { height: "2.9rem", compact: true };
}

function Header({ round, total }: { round: number; total: number }) {
  return (
    <div className="flex items-start justify-between">
      <Ribbon className="[--h:5.5rem]">
        <span className="text-[2.6rem]">Quem é mais provável…</span>
      </Ribbon>
      <span className="rounded-full bg-ink-2/85 px-6 py-2 text-3xl text-white ring-2 ring-white/30">
        Rodada {round} de {total}
      </span>
    </div>
  );
}

function Setup({ onChoose }: { onChoose(deck: DeckId): void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-10">
      <Ribbon className="[--h:7.5rem]">
        <span className="text-[3.6rem]">Qual versão vamos jogar?</span>
      </Ribbon>
      <div className="grid w-full max-w-[88rem] grid-cols-2 gap-10">
        {DECK_IDS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => onChoose(id)}
            className={cn(
              DECK_FRAME[id],
              "flex items-center gap-6 px-[3.5rem] py-[3.25rem] text-left text-white transition-transform [--f:5rem] hover:scale-105",
              "focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-amber-300",
            )}
          >
            <Mascot pose={DECK_POSE[id]} className="size-[16rem]" />
            <span className="flex min-w-0 flex-col gap-3">
              <Art src={DECK_EMBLEM[id]} className="h-[6rem] self-start" />
              <span className="text-5xl">{DECKS[id].label}</span>
              <span className="text-balance text-2xl text-white/85">{DECKS[id].description}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="rounded-full bg-ink-2/85 px-6 py-2 text-center text-2xl text-white">
        Escolha aqui na TV ou no celular do VIP
      </p>
    </div>
  );
}

function VotingMascot({ view }: { view: ViewOf<"voting"> }) {
  const left = useCountdown(view.remainingMs, view.round);
  return <Mascot pose={votingPose(view.deck, left <= HURRY_MS)} className="size-[22rem]" />;
}

function Seconds({ view }: { view: ViewOf<"voting"> }) {
  const left = useCountdown(view.remainingMs, view.round);
  return (
    <span className="w-20 text-right text-5xl tabular-nums text-white">
      {Math.ceil(left / 1000)}
    </span>
  );
}

function Voting({ view, players }: { view: ViewOf<"voting">; players: Players }) {
  const done = view.voters.filter((v) => v.voted).length;
  return (
    <>
      <Header round={view.round} total={view.totalRounds} />
      <div className="flex min-h-0 flex-1 items-center gap-6">
        <VotingMascot view={view} />
        <div
          key={view.round}
          className="ml-billboard ml-pop flex min-h-[22rem] flex-1 items-center justify-center"
        >
          <h1 className={cn("text-balance text-center leading-tight text-white", promptSize(view.prompt))}>
            …de {view.prompt}?
          </h1>
        </div>
      </div>
      <div className="flex justify-center gap-4">
        {view.voters.map((v) => {
          const player = players.find((p) => p.id === v.playerId);
          if (!player) return null;
          return (
            <div key={v.playerId} className="relative flex w-[7.5rem] flex-col items-center gap-1">
              <PlayerAvatar
                player={player}
                size="lg"
                className={cn("transition-opacity duration-300", !v.voted && "opacity-60")}
              />
              <span className="max-w-full truncate text-xl text-white">{player.name}</span>
              {v.voted && (
                <Art src={ART.stamp} className="ml-stamp absolute -right-1 -top-3 size-[3.6rem]" />
              )}
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-5">
        <Art src={ART.ballotBox} className="h-[4.5rem]" />
        <span className="whitespace-nowrap text-3xl text-white">
          {done} de {view.voters.length} já votaram
        </span>
        <TimeTube
          remainingMs={view.remainingMs}
          durationMs={view.durationMs}
          resetKey={view.round}
          className="flex-1 [--h:3.6rem]"
        />
        <Art src={ART.hourglass} className="h-[4rem]" />
        <Seconds view={view} />
      </div>
    </>
  );
}

const MOOD_TEXT: Readonly<Record<RevealMood, string>> = {
  nobody: "Ninguém votou! Ninguém pontua.",
  unanimous: "Unanimidade!",
  tie: "Deu empate!",
  winner: "O mais votado foi…",
};

/** Quem a turma escolheu, na explosão e de coroa. */
function Elected({ players }: { players: Players }) {
  const single = players.length === 1;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
      {players.map((player) => (
        <div
          key={player.id}
          className={cn(
            "ml-pop relative flex flex-col items-center",
            single ? "w-[21rem]" : players.length <= 4 ? "w-[10.5rem]" : "w-[7.5rem]",
          )}
        >
          {single && (
            <Art src={ART.burst} className="absolute left-1/2 top-[-3.2rem] w-[23rem] max-w-none -translate-x-1/2" />
          )}
          <div
            className={cn(
              "relative grid place-items-center",
              single ? "size-[14rem]" : players.length <= 4 ? "size-[8rem]" : "size-[6rem]",
            )}
          >
            <PlayerAvatar
              player={player}
              size="lg"
              className={single ? "scale-[1.5]" : players.length <= 4 ? "" : "scale-75"}
            />
            <Art
              src={ART.crown}
              className={cn(
                "absolute left-1/2 -translate-x-1/2",
                single ? "top-0 w-[6.5rem]" : players.length <= 4 ? "-top-3 w-[4.5rem]" : "-top-2 w-[3.2rem]",
              )}
            />
          </div>
          <span
            className={cn(
              "relative max-w-full truncate text-amber-300",
              single ? "mt-5 text-6xl" : "text-3xl",
            )}
          >
            {player.name}
          </span>
        </div>
      ))}
    </div>
  );
}

function ResultRow({
  entry,
  player,
  max,
  grown,
  size,
}: {
  entry: RevealEntry;
  player: PublicPlayer;
  max: number;
  grown: boolean;
  size: ReturnType<typeof rowSize>;
}) {
  const pct = max > 0 ? (entry.votes / max) * 100 : 0;
  const text = size.compact ? "text-2xl" : "text-3xl";
  return (
    <div
      className={cn(
        "flex items-center gap-4 px-[4rem]",
        entry.isWinner ? "ml-gold-row" : "ml-row",
      )}
      style={{ ["--h" as string]: size.height }}
    >
      <PlayerAvatar player={player} size={size.compact ? "xs" : "sm"} />
      <span className={cn("w-[11rem] truncate text-white", text)}>{player.name}</span>
      <div className={cn("flex-1 overflow-hidden rounded-full bg-ink", size.compact ? "h-4" : "h-6")}>
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-1000 ease-out",
            entry.isWinner ? "bg-amber-300" : "bg-violet-400",
          )}
          style={{ width: grown ? `${pct}%` : "0%" }}
        />
      </div>
      <span className={cn("w-10 text-right tabular-nums text-white", text)}>{entry.votes}</span>
      <span className={cn("w-[4.5rem] text-right tabular-nums text-emerald-300", text)}>
        {entry.gained > 0 ? `+${entry.gained}` : ""}
      </span>
    </div>
  );
}

function Reveal({ view, players }: { view: ViewOf<"reveal">; players: Players }) {
  const grown = useGrown();
  const mood = revealMood(view);
  const max = view.results[0]?.votes ?? 0;
  const winners = players.filter((p) => view.winnerIds.includes(p.id));
  const size = rowSize(view.results.length);
  return (
    <>
      <Header round={view.round} total={view.totalRounds} />
      <h2 className="text-balance text-center text-4xl text-white">…de {view.prompt}?</h2>
      <div className="flex min-h-0 flex-1 items-center gap-8">
        <div className="flex w-[46rem] shrink-0 flex-col items-center gap-6">
          <p className="text-5xl text-white">{MOOD_TEXT[mood]}</p>
          <div className="flex min-h-[23rem] items-center justify-center gap-2">
            <Mascot
              pose={MOOD_POSE[mood]}
              className={winners.length > 1 ? "size-[15rem]" : "size-[20rem]"}
            />
            {mood === "nobody" ? (
              <Art src={ART.emptyBox} className="ml-pop w-[17rem]" />
            ) : (
              <Elected players={winners} />
            )}
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          {view.results.map((entry) => {
            const player = players.find((p) => p.id === entry.playerId);
            return player ? (
              <ResultRow
                key={entry.playerId}
                entry={entry}
                player={player}
                max={max}
                grown={grown}
                size={size}
              />
            ) : null;
          })}
        </div>
      </div>
    </>
  );
}

const TITLE_ART: Readonly<Record<GameTitle["id"], string>> = {
  "most-elected": ART.medal,
  "in-sync": ART.highFive,
};

function TitleCard({ title, players }: { title: GameTitle; players: Players }) {
  return (
    <div className="ml-card flex w-full items-center gap-5 px-[3rem] py-[1.6rem] text-ink [--f:2.6rem]">
      <Art src={TITLE_ART[title.id]} className="size-[5.5rem] shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="text-2xl text-violet-800">{title.label}</div>
        <div className="line-clamp-2 text-4xl leading-tight">
          {title.playerIds.map((id) => nameOf(players, id)).join(" e ")}
        </div>
      </div>
      <div className="text-4xl text-violet-800">{title.count}x</div>
    </div>
  );
}

function RankingRow({
  entry,
  player,
  size,
}: {
  entry: FinalEntry;
  player: PublicPlayer;
  size: ReturnType<typeof rowSize>;
}) {
  const text = size.compact ? "text-2xl" : "text-3xl";
  return (
    <div
      className={cn(
        "flex items-center gap-4 px-[4rem] text-white",
        entry.rank === 1 ? "ml-gold-row" : "ml-row",
      )}
      style={{ ["--h" as string]: size.height }}
    >
      <span className={cn("w-12 text-amber-300", text)}>{entry.rank}º</span>
      <PlayerAvatar player={player} size={size.compact ? "xs" : "sm"} />
      <span className={cn("min-w-0 flex-1 truncate", text)}>{player.name}</span>
      <span className="whitespace-nowrap text-xl text-white/85">
        eleito(a) {entry.timesElected}x
      </span>
      <span className={cn("w-[5.5rem] text-right tabular-nums text-emerald-300", text)}>
        {entry.points}
      </span>
    </div>
  );
}

function Final({ view, players }: { view: ViewOf<"final">; players: Players }) {
  const size = rowSize(view.ranking.length);
  return (
    <>
      <Ribbon className="mx-auto [--h:7rem]">
        <span className="text-[3.4rem]">Fim de jogo!</span>
      </Ribbon>
      <div className="flex min-h-0 flex-1 items-center gap-10">
        <div className="flex w-[40rem] shrink-0 flex-col items-center gap-4">
          <Mascot pose="campeao" className="size-[20rem]" />
          {view.titles.map((t) => (
            <TitleCard key={t.id} title={t} players={players} />
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          {view.ranking.map((entry) => {
            const player = players.find((p) => p.id === entry.playerId);
            return player ? (
              <RankingRow key={entry.playerId} entry={entry} player={player} size={size} />
            ) : null;
          })}
        </div>
      </div>
    </>
  );
}

/** Toca os sons de cada mudança (nada na primeira view: uma TV recarregada fica quieta). */
function useGameSounds(view: HostView): void {
  usePreloadClips(SOUND_URLS);
  const previous = useRef<HostView | null>(null);
  useEffect(() => {
    if (previous.current) for (const clip of soundsFor(previous.current, view)) playClip(clip);
    previous.current = view;
  }, [view]);

  // Tique-taque dos últimos segundos, uma vez por rodada (o relógio é reajustado a cada voto).
  const round = view.phase === "voting" ? view.round : null;
  const wait = view.phase === "voting" ? view.remainingMs - HURRY_MS : -1;
  const hurried = useRef<number | null>(null);
  useEffect(() => {
    if (round === null || wait < 0 || hurried.current === round) return;
    const id = setTimeout(() => {
      hurried.current = round;
      playClip(SOUNDS.hurry);
    }, wait);
    return () => clearTimeout(id);
  }, [round, wait]);
}

export default function MostLikelyHost({
  view,
  players,
  sendInput,
}: HostViewProps<HostView, Input>) {
  usePreloadArt(HOST_ART);
  useGameSounds(view);
  return (
    <div className="flex w-full flex-1 flex-col gap-5">
      <MostLikelyStyles />
      <StageBackdrop />
      {view.phase === "setup" && (
        <Setup onChoose={(deck) => sendInput({ type: "start", deck })} />
      )}
      {view.phase === "voting" && <Voting view={view} players={players} />}
      {view.phase === "reveal" && <Reveal key={view.round} view={view} players={players} />}
      {view.phase === "final" && <Final view={view} players={players} />}
    </div>
  );
}
