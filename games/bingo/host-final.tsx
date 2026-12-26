"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, PlayerAvatar } from "@party-games/ui";
import type { ReactNode } from "react";
import { ART, parrotArt } from "./art";
import { LETTER_COLOR } from "./look";
import { ballLabel } from "./numbers";
import {
  cardOwnerName,
  elapsedLabel,
  placeLabel,
  sortedWinners,
  stageLabel,
  WIN_MODE_LABEL,
} from "./texts";
import type { HostView, Letter, StatsView, WinnerView } from "./types";

type Players = readonly PublicPlayer[];

const LETTERS: readonly Letter[] = ["B", "I", "N", "G", "O"];

/* Posição de cada degrau na arte do pódio (230x105): centro e topo, em % da largura/altura. */
const PODIUM_SPOTS = [
  { place: 1, left: 52, top: 4 },
  { place: 2, left: 17, top: 33 },
  { place: 3, left: 86, top: 33 },
] as const;

interface Entrant {
  key: string;
  playerId: string | null;
  cardId: string;
  prizes: number;
  firstBall: number;
}

/** Quem ganhou mais prêmios (empate: quem ganhou primeiro). */
function podiumEntrants(winners: readonly WinnerView[]): Entrant[] {
  const byOwner = new Map<string, Entrant>();
  for (const w of winners) {
    const key = w.playerId ?? `card:${w.cardId}`;
    const cur = byOwner.get(key);
    if (cur) {
      cur.prizes += 1;
      cur.firstBall = Math.min(cur.firstBall, w.ballCount);
    } else {
      byOwner.set(key, {
        key,
        playerId: w.playerId,
        cardId: w.cardId,
        prizes: 1,
        firstBall: w.ballCount,
      });
    }
  }
  return [...byOwner.values()].sort((a, b) => b.prizes - a.prizes || a.firstBall - b.firstBall);
}

function Who({ entrant, players, big }: { entrant: Entrant; players: Players; big?: boolean }) {
  const player = entrant.playerId ? players.find((p) => p.id === entrant.playerId) : undefined;
  return (
    <div className="flex w-44 flex-col items-center gap-1 text-center">
      {player ? (
        <PlayerAvatar player={player} size="lg" />
      ) : (
        <span className="flex h-24 w-24 items-center justify-center rounded-full bg-white text-3xl font-black text-ink ring-4 ring-amber-300">
          <Icon name="cards" />
        </span>
      )}
      <span
        className={`max-w-full truncate font-black text-white ${big ? "text-3xl" : "text-2xl"}`}
      >
        {cardOwnerName(players, entrant.playerId, entrant.cardId)}
      </span>
    </div>
  );
}

function Podium({ winners, players }: { winners: readonly WinnerView[]; players: Players }) {
  const top = podiumEntrants(winners).slice(0, 3);
  return (
    <div className="relative mx-auto mt-56 w-[36rem] shrink-0">
      <img src={ART.podium} alt="" className="block w-full" draggable={false} />
      {PODIUM_SPOTS.map((spot) => {
        const entrant = top[spot.place - 1];
        if (!entrant) return null;
        return (
          <div
            key={spot.place}
            className="absolute -translate-x-1/2"
            style={{ left: `${spot.left}%`, bottom: `${100 - spot.top}%` }}
          >
            <Who entrant={entrant} players={players} big={spot.place === 1} />
          </div>
        );
      })}
    </div>
  );
}

function PrizeList({ view, players }: { view: HostView; players: Players }) {
  const sorted = sortedWinners(view.winners);
  return (
    <div className="flex w-full flex-col gap-3">
      {view.settings.stages.map((stage, i) => {
        const list = sorted.filter((w) => w.stage === i);
        return (
          <div key={i} className="rounded-2xl bg-ink-2/85 p-4">
            <div className="flex flex-wrap items-baseline gap-x-4">
              <span className="text-3xl font-black text-amber-300">{stageLabel(i)}</span>
              <span className="text-2xl font-bold text-white">{WIN_MODE_LABEL[stage.mode]}</span>
              {stage.prize && (
                <span className="text-2xl font-black text-emerald-300">
                  <Icon name="trophy" /> {stage.prize}
                </span>
              )}
            </div>
            {list.length === 0 ? (
              <p className="mt-1 text-2xl text-white/80">Ninguém fez este bingo.</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1">
                {list.map((w) => (
                  <li key={w.cardId} className="flex items-center gap-4 text-2xl text-white">
                    <span className="w-32 font-black text-amber-300">{placeLabel(w.place)}</span>
                    <span className="flex-1 truncate font-bold">
                      {cardOwnerName(players, w.playerId, w.cardId)}
                    </span>
                    <span className="text-xl text-white/80">na {w.ballCount}ª bolinha</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

function durationText(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return min > 0 ? `${min} min ${sec} s` : `${sec} s`;
}

function StatLine({ icon, children }: { icon: "target" | "alert" | "timer" | "star"; children: ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-2xl text-white">
      <Icon name={icon} className="shrink-0 text-amber-300" /> <span>{children}</span>
    </p>
  );
}

function nameOf(players: Players, id: string): string {
  return players.find((p) => p.id === id)?.name ?? "Alguém";
}

function topOf(
  list: readonly { playerId: string; count: number }[],
  players: Players,
): string | null {
  const best = list[0];
  if (!best) return null;
  const tied = list.filter((x) => x.count === best.count).map((x) => nameOf(players, x.playerId));
  return `${tied.join(", ")} (${best.count}×)`;
}

function Stats({ stats, players }: { stats: StatsView; players: Players }) {
  const max = Math.max(1, ...LETTERS.map((l) => stats.letterCounts[l]));
  const near = topOf(stats.nearCounts, players);
  const fake = topOf(stats.falseClaims, players);
  return (
    <div className="flex w-full flex-col gap-4 rounded-2xl bg-ink-2/85 p-5">
      <h2 className="text-3xl font-black text-white">Estatísticas</h2>
      <div className="flex gap-8 text-white">
        <span className="text-2xl">
          <b className="text-4xl font-black text-amber-300">{stats.ballsDrawn}</b> bolinhas
        </span>
        <span className="text-2xl">
          <b className="text-4xl font-black text-amber-300">{elapsedLabel(stats.durationMs)}</b>{" "}
          de jogo
        </span>
      </div>
      <div className="flex h-32 items-end gap-3" aria-label="Bolinhas por letra">
        {LETTERS.map((letter) => (
          <div key={letter} className="flex flex-1 flex-col items-center justify-end gap-1">
            <span className="text-xl font-black text-white">{stats.letterCounts[letter]}</span>
            <div
              className="w-full rounded-t-lg"
              style={{
                height: `${(stats.letterCounts[letter] / max) * 5}rem`,
                minHeight: "0.25rem",
                backgroundColor: LETTER_COLOR[letter],
              }}
            />
            <span className="text-2xl font-black text-white">{letter}</span>
          </div>
        ))}
      </div>
      {stats.firstWinBall !== null && (
        <StatLine icon="star">
          Primeiro bingo na <b>{stats.firstWinBall}ª</b> bolinha
        </StatLine>
      )}
      {near && <StatLine icon="target">Mais vezes “por uma!”: <b>{near}</b></StatLine>}
      {fake && <StatLine icon="alert">Gritou bingo à toa: <b>{fake}</b></StatLine>}
      {stats.longestWait && (
        <StatLine icon="timer">
          O {ballLabel(stats.longestWait.n)} demorou <b>{durationText(stats.longestWait.waitMs)}</b>
        </StatLine>
      )}
    </div>
  );
}

/**
 * Tela final da TV: pódio, prêmios por colocação e estatísticas, lado a lado para caber sem rolar
 * (ela some sozinha em `FINAL_MS`, ninguém rolaria a TV).
 */
export function Final({ view, players }: { view: HostView; players: Players }) {
  const hasWinners = view.winners.length > 0;
  const stats = view.stats && <Stats stats={view.stats} players={players} />;
  return (
    <div className="relative min-h-0 flex-1">
      <div className="absolute inset-0 flex flex-col items-center gap-4 overflow-y-auto">
        <img src={ART.confetti} alt="" className="pointer-events-none absolute left-0 top-0 h-48 opacity-90" draggable={false} />
        <img src={ART.confetti} alt="" className="pointer-events-none absolute right-0 top-0 h-48 -scale-x-100 opacity-90" draggable={false} />
        <div className="flex shrink-0 items-center gap-6">
          <img src={parrotArt("trofeu")} alt="" className="h-36 w-auto" draggable={false} />
          <h1 className="text-[6rem] font-black leading-none text-white">Fim do bingo!</h1>
        </div>
        {hasWinners ? (
          <div className="grid w-full grid-cols-[36rem_minmax(0,1fr)_minmax(0,1fr)] items-start gap-5">
            <Podium winners={view.winners} players={players} />
            <PrizeList view={view} players={players} />
            {stats}
          </div>
        ) : (
          <>
            <p className="py-4 text-5xl font-black text-white/85">Ninguém fez bingo desta vez.</p>
            <div className="w-full max-w-6xl">{stats}</div>
          </>
        )}
      </div>
    </div>
  );
}
