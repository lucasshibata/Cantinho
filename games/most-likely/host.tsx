"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { Icon, PlayerAvatar, cn, useEventSound } from "@party-games/ui";
import { DECKS, DECK_IDS } from "./decks";
import type { DeckId } from "./decks";
import type { HostView, Input, RevealEntry } from "./types";
import { useCountdown, useGrown } from "./use-countdown";

type Players = readonly PublicPlayer[];

function nameOf(players: Players, id: string): string {
  return players.find((p) => p.id === id)?.name ?? "?";
}

function Header({ round, total }: { round: number; total: number }) {
  return (
    <div className="flex items-center justify-between text-3xl font-bold text-white/85">
      <span>Quem é mais provável…</span>
      <span className="rounded-full bg-ink-2/85 px-6 py-2">
        Rodada {round} de {total}
      </span>
    </div>
  );
}

function Prompt({ text }: { text: string }) {
  return (
    <h1 className="text-balance text-center text-7xl font-black leading-tight text-white">
      …de {text}?
    </h1>
  );
}

function TimeBar({
  remainingMs,
  durationMs,
  resetKey,
}: {
  remainingMs: number;
  durationMs: number;
  resetKey: unknown;
}) {
  const left = useCountdown(remainingMs, resetKey);
  const pct = durationMs > 0 ? Math.min(100, (left / durationMs) * 100) : 0;
  return (
    <div className="flex items-center gap-6">
      <div className="h-6 flex-1 overflow-hidden rounded-full bg-ink-2/85">
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-100 ease-linear",
            pct > 25 ? "bg-violet-400" : "bg-rose-400",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="w-24 text-right text-5xl font-black tabular-nums text-white">
        {Math.ceil(left / 1000)}
      </span>
    </div>
  );
}

function Setup({ onChoose }: { onChoose(deck: DeckId): void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-12">
      <h1 className="text-balance text-center text-7xl font-black text-white">
        Qual versão vamos jogar?
      </h1>
      <div className="grid w-full max-w-6xl grid-cols-2 gap-8">
        {DECK_IDS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => onChoose(id)}
            className={cn(
              "flex flex-col items-center gap-4 rounded-3xl bg-ink-2/85 p-10 text-center text-white ring-4 transition-transform hover:scale-105",
              "focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-amber-300",
              id === "adult" ? "ring-rose-400" : "ring-violet-400",
            )}
          >
            <span className={cn("text-8xl", id === "adult" ? "text-rose-400" : "text-violet-300")}>
              <Icon name={id === "adult" ? "fire" : "smile"} />
            </span>
            <span className="text-5xl font-black">{DECKS[id].label}</span>
            <span className="text-balance text-2xl font-bold text-white/85">
              {DECKS[id].description}
            </span>
          </button>
        ))}
      </div>
      <p className="text-center text-2xl font-bold text-white/85">
        Escolha aqui na TV ou no celular do VIP
      </p>
    </div>
  );
}

function Voting({
  view,
  players,
}: {
  view: Extract<HostView, { phase: "voting" }>;
  players: Players;
}) {
  const done = view.voters.filter((v) => v.voted).length;
  return (
    <>
      <Header round={view.round} total={view.totalRounds} />
      <div className="flex flex-1 items-center justify-center">
        <Prompt text={view.prompt} />
      </div>
      <div className="flex flex-wrap justify-center gap-6">
        {view.voters.map((v) => {
          const player = players.find((p) => p.id === v.playerId);
          if (!player) return null;
          return (
            <div
              key={v.playerId}
              className={cn(
                "relative transition-all duration-300",
                v.voted ? "scale-100 opacity-100" : "scale-95 opacity-50",
              )}
            >
              <PlayerAvatar player={player} size="lg" showName />
              {v.voted && (
                <span className="absolute -right-1 -top-1 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-2xl font-black text-white">
                  <Icon name="check" />
                </span>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-center text-2xl font-bold text-white/85">
        {done} de {view.voters.length} já votaram
      </p>
      <TimeBar remainingMs={view.remainingMs} durationMs={view.durationMs} resetKey={view.round} />
    </>
  );
}

function ResultRow({
  entry,
  player,
  max,
  grown,
}: {
  entry: RevealEntry;
  player: PublicPlayer;
  max: number;
  grown: boolean;
}) {
  const pct = max > 0 ? (entry.votes / max) * 100 : 0;
  return (
    <div
      className={cn(
        "flex items-center gap-5 rounded-2xl p-2 transition-colors",
        entry.isWinner && "bg-amber-400/15",
      )}
    >
      <PlayerAvatar player={player} size="md" />
      <span className="w-48 truncate text-2xl font-bold text-white">{player.name}</span>
      <div className="h-12 flex-1 overflow-hidden rounded-full bg-ink-2/85">
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-1000 ease-out",
            entry.isWinner ? "bg-amber-400" : "bg-white/40",
          )}
          style={{ width: grown ? `${pct}%` : "0%" }}
        />
      </div>
      <span className="w-16 text-right text-4xl font-black tabular-nums text-white">
        {entry.votes}
      </span>
      <span className="w-28 text-right text-2xl font-bold text-emerald-300">
        {entry.gained > 0 ? `+${entry.gained}` : ""}
      </span>
    </div>
  );
}

function Reveal({
  view,
  players,
}: {
  view: Extract<HostView, { phase: "reveal" }>;
  players: Players;
}) {
  const grown = useGrown();
  const max = view.results[0]?.votes ?? 0;
  const winnerNames = view.winnerIds.map((id) => nameOf(players, id));
  return (
    <>
      <Header round={view.round} total={view.totalRounds} />
      <h2 className="text-balance text-center text-4xl font-bold text-white/80">
        …de {view.prompt}?
      </h2>
      <div className="text-center text-6xl font-black text-amber-300">
        {view.nobodyVoted
          ? "Ninguém votou! Ninguém pontua."
          : <><Icon name="trophy" /> {winnerNames.join(" e ")}{winnerNames.length > 1 ? " empataram!" : "!"}</>}
      </div>
      <div className="flex flex-1 flex-col justify-center gap-2 overflow-hidden">
        {view.results.map((entry) => {
          const player = players.find((p) => p.id === entry.playerId);
          return player ? (
            <ResultRow key={entry.playerId} entry={entry} player={player} max={max} grown={grown} />
          ) : null;
        })}
      </div>
    </>
  );
}

function Final({
  view,
  players,
}: {
  view: Extract<HostView, { phase: "final" }>;
  players: Players;
}) {
  return (
    <>
      <h1 className="text-center text-7xl font-black text-white">Fim de jogo!</h1>
      <div className="flex flex-wrap justify-center gap-6">
        {view.titles.map((t) => (
          <div key={t.id} className="rounded-3xl bg-amber-400/20 px-8 py-4 text-center">
            <div className="text-2xl font-bold text-amber-300">{t.label}</div>
            <div className="text-4xl font-black text-white">
              {t.playerIds.map((id) => nameOf(players, id)).join(" e ")}
            </div>
            <div className="text-xl text-white/80">{t.count}x</div>
          </div>
        ))}
      </div>
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-3">
        {view.ranking.map((entry) => {
          const player = players.find((p) => p.id === entry.playerId);
          if (!player) return null;
          return (
            <div
              key={entry.playerId}
              className="flex items-center gap-5 rounded-2xl bg-ink-2/85 px-5 py-2"
            >
              <span className="w-12 text-4xl font-black text-white/85">{entry.rank}º</span>
              <PlayerAvatar player={player} size="md" />
              <span className="flex-1 truncate text-3xl font-bold text-white">{player.name}</span>
              <span className="text-xl text-white/80">eleito(a) {entry.timesElected}x</span>
              <span className="w-32 text-right text-4xl font-black tabular-nums text-emerald-300">
                {entry.points}
              </span>
            </div>
          );
        })}
      </div>
    </>
  );
}

function eventType(event: unknown): string | null {
  if (typeof event !== "object" || event === null) return null;
  const type = (event as { type?: unknown }).type;
  return typeof type === "string" ? type : null;
}

export default function MostLikelyHost({
  view,
  players,
  sendInput,
  lastEvent,
}: HostViewProps<HostView, Input>) {
  useEventSound(lastEvent, (event) => {
    const type = eventType(event);
    if (type === "round_start") return "turn";
    if (type === "vote_cast") return "tap";
    if (type === "reveal") return "match";
    return null;
  });
  return (
    <div className="flex w-full flex-1 flex-col gap-6">
      {view.phase === "setup" && (
        <Setup onChoose={(deck) => sendInput({ type: "start", deck })} />
      )}
      {view.phase === "voting" && <Voting view={view} players={players} />}
      {view.phase === "reveal" && <Reveal key={view.round} view={view} players={players} />}
      {view.phase === "final" && <Final view={view} players={players} />}
    </div>
  );
}
