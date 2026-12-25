"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import {
  Icon,
  InlineAvatar,
  PlayerAvatar,
  cn,
  useEventSound,
  usePreloadClips,
} from "@party-games/ui";
import type { PublicPlayer } from "@party-games/protocol";
import { useEffect } from "react";
import { AttackStage, preloadAttackArt } from "./attack-stage";
import { ATTACKS, attackFor } from "./attacks";
import { stageName } from "./bracket";
import { CardView, ELEMENT_LOOK } from "./card-view";
import { Backers, BracketBoard, BracketScreen } from "./host-bracket";
import { winsNeeded } from "./settings";
import { SetupPanel } from "./setup-panel";
import { SOUND_URLS, soundFor } from "./sounds";
import { Arena } from "./table-backdrop";
import { useCountdown } from "./use-countdown";
import type { Element, HostPlayerInfo, HostView, Input, Reason } from "./types";
import { isGameEvent } from "./types";

const REASON_TEXT: Record<Reason, (winnerElement: string, loserElement: string) => string> = {
  element: (w, l) => `${w} vence ${l}!`,
  value: () => "Mesmo elemento: o maior número vence!",
  draw: () => "Mesmo elemento e mesmo número: empate!",
};

/** Rounds won, out of the ones needed. */
function WinPips({ wins, needed }: { wins: number; needed: number }) {
  return (
    <div className="flex gap-1.5" role="img" aria-label={`${wins} de ${needed} vitórias`}>
      {Array.from({ length: needed }, (_, i) => (
        <span
          key={i}
          className={cn(
            "size-5 rounded-full ring-2",
            i < wins ? "bg-amber-300 ring-amber-300" : "bg-ink-2 ring-white/50",
          )}
        />
      ))}
    </div>
  );
}

function HandElements({ elements }: { elements: Element[] }) {
  return (
    <div
      className="flex gap-2 rounded-full bg-ink-2/85 px-4 py-1.5 text-3xl"
      role="img"
      aria-label={`Na mão: ${elements.map((e) => ELEMENT_LOOK[e].label).join(", ")}`}
    >
      {elements.map((element, i) => (
        <Icon key={i} name={element} className={ELEMENT_COLOR[element]} />
      ))}
    </div>
  );
}

const ELEMENT_COLOR: Record<Element, string> = {
  fire: "text-orange-400",
  water: "text-sky-400",
  ice: "text-cyan-200",
};

function Scoreboard({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  return (
    <div className="flex items-center justify-center gap-10 rounded-3xl bg-ink-2/85 px-8 py-2">
      {view.players.map((info, i) => {
        const player = byId.get(info.playerId);
        if (!player) return null;
        return (
          <div key={info.playerId} className="flex items-center gap-4">
            {i === 1 && <span className="mr-6 text-3xl font-black text-white/40">×</span>}
            <PlayerAvatar player={player} size="md" />
            <div>
              <div className="text-2xl font-black text-white">{player.name}</div>
              <WinPips wins={info.wins} needed={winsNeeded(view.bestOf)} />
              <Backers view={view} targetId={info.playerId} byId={byId} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Choosing({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  const left = useCountdown(view.remainingMs, `${view.fight}:${view.round}`);
  return (
    <div className="relative">
      <div className="flex items-start justify-center gap-[8rem]">
        {view.players.map((info: HostPlayerInfo) => {
          const player = byId.get(info.playerId);
          return (
            <div key={info.playerId} className="flex flex-col items-center gap-2">
              <CardView
                card={null}
                size="xl"
                className={cn(info.hasChosen && "[&>div]:bg-emerald-600 [&>div]:text-white")}
              />
              <div className="text-2xl font-black text-white">
                {info.hasChosen ? (
                  <>
                    <Icon name="checkCircle" /> Pronto!
                  </>
                ) : (
                  "Escolhendo…"
                )}
              </div>
              <div className="text-lg font-bold text-white/80">
                {player?.name} · {info.cardsLeft} cartas na mão
              </div>
              {info.elements && <HandElements elements={info.elements} />}
            </div>
          );
        })}
      </div>
      {left !== null && (
        <div className="absolute inset-x-0 top-[8.5rem] flex flex-col items-center text-4xl font-black tabular-nums text-white">
          <Icon name="timer" /> {Math.ceil(left / 1000)}s
        </div>
      )}
    </div>
  );
}

function Reveal({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  const record = view.reveal;
  const [first, second] = record?.plays ?? [];
  if (!record || !first || !second) return null;
  const winnerPlay = record.plays.find((p) => p.playerId === record.winnerId);
  const loserPlay = record.plays.find((p) => p.playerId !== record.winnerId);
  const kind = attackFor(record);
  const text = kind
    ? ATTACKS[kind].caption
    : REASON_TEXT[record.reason](
        winnerPlay ? ELEMENT_LOOK[winnerPlay.card.element].label : "",
        loserPlay ? ELEMENT_LOOK[loserPlay.card.element].label : "",
      );
  const winner = record.winnerId ? byId.get(record.winnerId) : undefined;
  const label = (playerId: string, auto: boolean) => {
    const player = byId.get(playerId);
    return (
      <div className="flex flex-col items-center gap-1">
        <div className="text-2xl font-black text-white">
          {player && <InlineAvatar player={player} />} {player?.name}
        </div>
        {auto && <div className="text-sm font-bold text-white/80">(carta sorteada: sem tempo)</div>}
      </div>
    );
  };
  const winnerIndex = record.winnerId === null ? null : record.winnerId === first.playerId ? 0 : 1;
  return (
    <AttackStage
      key={`${view.fight}:${record.round}`}
      fit
      kind={kind}
      winnerIndex={winnerIndex}
      plays={[
        { card: first.card, label: label(first.playerId, first.auto) },
        { card: second.card, label: label(second.playerId, second.auto) },
      ]}
      footer={
        <>
          <div className="text-5xl font-black text-amber-300">
            {winner ? `${winner.name} venceu a rodada!` : "Empate!"}
          </div>
          <div className="text-2xl font-bold text-white/85">{text}</div>
        </>
      }
    />
  );
}

function Final({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  const winner = view.championId ? byId.get(view.championId) : undefined;
  if (view.bracket) {
    return (
      <>
        <div className="flex items-center gap-6 text-6xl font-black text-amber-300">
          {winner && <PlayerAvatar player={winner} size="lg" />}
          <span>
            <Icon name="crown" /> {winner?.name ?? "Ninguém"} é o campeão!
          </span>
        </div>
        <BracketBoard view={view} byId={byId} />
        {view.topGuessers.length > 0 && (
          <p className="flex flex-wrap items-center justify-center gap-4 text-2xl font-bold text-white">
            <span>
              <Icon name="target" /> Melhores palpites:
            </span>
            {view.topGuessers.map(({ playerId, hits }) => {
              const player = byId.get(playerId);
              return (
                player && (
                  <span key={playerId} className="inline-flex items-center gap-2">
                    <InlineAvatar player={player} /> {player.name} ({hits})
                  </span>
                )
              );
            })}
          </p>
        )}
      </>
    );
  }
  return (
    <>
      <div className="text-center text-5xl font-black text-amber-300">
        <Icon name="trophy" /> {winner?.name ?? "Ninguém"} venceu o duelo!
      </div>
      <ul className="flex flex-wrap justify-center gap-4">
        {view.history.map((r) => {
          const w = r.winnerId ? byId.get(r.winnerId) : undefined;
          return (
            <li
              key={r.round}
              className="rounded-2xl bg-ink-2/85 px-5 py-3 text-center text-xl font-bold text-white"
            >
              <div className="text-sm text-white/80">Rodada {r.round}</div>
              {w ? (
                <span className="inline-flex items-center gap-1.5">
                  <InlineAvatar player={w} /> {w.name}
                </span>
              ) : (
                "Empate"
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default function ElementalCardsHost({
  view,
  players,
  lastEvent,
  sendInput,
}: HostViewProps<HostView, Input>) {
  useEffect(preloadAttackArt, []);
  usePreloadClips(SOUND_URLS);
  useEventSound(lastEvent, (event) => (isGameEvent(event) ? soundFor(event) : null));
  const byId = new Map(players.map((p) => [p.id, p]));
  const fighting = view.phase === "choosing" || view.phase === "reveal";
  const inArena = fighting || (view.phase === "final" && !view.bracket);
  const stage =
    view.bracket && view.current ? `${stageName(view.current.round, view.bracket.length)} · ` : "";
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-[1.25rem]">
      {view.phase === "setup" && (
        <>
          <h1 className="text-5xl font-black text-white">Como vai ser a luta?</h1>
          <SetupPanel
            tv
            settings={view.settings}
            participantIds={view.participantIds}
            players={players}
            onConfigure={(settings) => sendInput({ type: "configure", settings })}
            onStart={() => sendInput({ type: "start" })}
          />
        </>
      )}
      {view.phase === "bracket" && (
        <BracketScreen view={view} byId={byId} onNext={() => sendInput({ type: "next_fight" })} />
      )}
      {inArena && (
        <>
          <Arena
            title={
              fighting ? `${stage}Rodada ${view.round} · Melhor de ${view.bestOf}` : "Fim do duelo"
            }
          >
            {view.phase === "choosing" && <Choosing view={view} byId={byId} />}
            {view.phase === "reveal" && <Reveal view={view} byId={byId} />}
            {view.phase === "final" && <Final view={view} byId={byId} />}
          </Arena>
          <Scoreboard view={view} byId={byId} />
        </>
      )}
      {view.phase === "final" && !inArena && <Final view={view} byId={byId} />}
    </div>
  );
}
