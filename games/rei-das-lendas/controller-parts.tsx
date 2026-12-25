"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { BigButton, Icon, cn } from "@party-games/ui";
import { useEffect, useState } from "react";
import { getCardDef } from "./cards";
import { CardView } from "./card-view";
import { WIN_FAME, YIELD_MS } from "./constants";
import { secondsLeft } from "./controller-format";
import { CreaturePortrait, MonsterBadge } from "./monster-badge";
import { ART, type TokenKind } from "./art";
import { Token } from "./token";
import { Sheet } from "./rules-sheet";
import type { EndReason, PlayerView, SeatView } from "./types";

const REASON_TEXT: Record<EndReason, string> = {
  fame: "Chegou à fama máxima",
  last_standing: "Última lenda de pé",
  no_survivors: "Ninguém sobrou: vence quem caiu por último",
  abandoned: "Partida encerrada",
};

export function playerOf(
  players: readonly PublicPlayer[],
  id: string | null,
): PublicPlayer | undefined {
  return players.find((p) => p.id === id);
}

export function nameOf(players: readonly PublicPlayer[], id: string | null): string {
  return playerOf(players, id)?.name ?? "jogador";
}

function Stat({ token, label, value }: { token: TokenKind; label: string; value: string }) {
  return (
    <div
      className="flex min-h-9 items-center gap-2 rounded-xl bg-ink-2/85 px-2 py-1 ring-1 ring-white/20 landscape:flex-col landscape:gap-0 landscape:px-0.5"
      role="group"
      aria-label={label}
    >
      <Token kind={token} className="text-xl" />
      <span className="text-sm font-bold text-white/85 landscape:hidden">{label}</span>
      <span className="ml-auto whitespace-nowrap text-lg font-black tabular-nums landscape:ml-0 landscape:text-[clamp(0.75rem,2vw,1.125rem)]">
        {value}
      </span>
    </div>
  );
}

/** Where a monster stands, pt-BR. */
export function spotLabel(seat: SeatView): string {
  if (!seat.alive) return seat.removed ? "Saiu" : "Derrotado";
  if (seat.spot === "olimpo") return "No Olimpo";
  if (seat.spot === "santuario") return "No Santuário";
  return "Fora";
}

/** My status, always visible: life, fame, energy, spot and the "Fixo" cards. */
export function StatusPanel({
  view,
  me,
  players,
  onCard,
  onRules,
  onOthers,
}: {
  view: PlayerView;
  me: PublicPlayer;
  players: readonly PublicPlayer[];
  onCard: (cardId: string) => void;
  onRules: () => void;
  onOthers: () => void;
}) {
  const seat = view.me;
  return (
    <section
      className="flex min-h-0 flex-col gap-2 portrait:shrink-0 landscape:overflow-y-auto"
      aria-label="Sua lenda"
    >
      {seat ? (
        <>
          <MonsterBadge
            player={playerOf(players, me.id)}
            monsterIndex={seat.monsterIndex}
            size="md"
            pose={seat.alive ? null : "derrotada"}
          />
          {/* On its side the phone is short: the three numbers share one row. */}
          <div className="flex flex-col gap-2 landscape:grid landscape:grid-cols-3 landscape:gap-1">
            <Stat token="hp" label="Vida" value={`${seat.hp}/${seat.maxHp}`} />
            <Stat token="fame" label="Fama" value={`${seat.fame}/${WIN_FAME}`} />
            <Stat token="energy" label="Energia" value={`${seat.energy}`} />
          </div>
          <p
            className={cn(
              "rounded-xl px-2 py-1 text-center text-sm font-black ring-1 ring-white/20",
              seat.spot ? "bg-amber-300 text-ink" : "bg-ink-2/85",
            )}
          >
            {spotLabel(seat)}
          </p>
          {seat.cardIds.length > 0 && (
            <div className="flex flex-wrap gap-1.5" aria-label="Cartas fixas">
              {seat.cardIds.map((id, i) => (
                <button
                  key={`${id}-${i}`}
                  type="button"
                  onClick={() => onCard(id)}
                  aria-label={getCardDef(id).name}
                  className="min-h-11 w-full min-w-0 touch-manipulation rounded-lg text-left"
                >
                  <CardView cardId={id} compact />
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <p className="rounded-xl bg-ink-2/85 p-3 text-center text-base font-black ring-1 ring-white/20">
          <Icon name="eye" /> Você está assistindo
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 landscape:gap-1">
        <button
          type="button"
          onClick={onOthers}
          className="inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-full bg-ink-2/85 px-3 text-sm font-black ring-2 ring-white/30 landscape:gap-1 landscape:px-1"
        >
          <Icon name="users" /> Lendas
        </button>
        <button
          type="button"
          onClick={onRules}
          className="inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-full bg-ink-2/85 px-3 text-sm font-black ring-2 ring-white/30 landscape:gap-1 landscape:px-1"
        >
          <Icon name="question" /> Regras
        </button>
      </div>
    </section>
  );
}

/** Spots and recent feed lines (read only). */
export function TablePanel({
  view,
  players,
}: {
  view: PlayerView;
  players: readonly PublicPlayer[];
}) {
  const spots = (["olimpo", "santuario"] as const).slice(0, view.spotCount);
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-1">
        {spots.map((spot) => {
          const id = view.spots[spot];
          return (
            <li
              key={spot}
              className="flex items-center justify-between gap-2 rounded-xl bg-ink-2/85 px-3 py-1.5 text-sm font-bold ring-1 ring-white/20"
            >
              <span className="text-white/85">{spot === "olimpo" ? "Olimpo" : "Santuário"}</span>
              <span className="truncate font-black">{id ? nameOf(players, id) : "vazio"}</span>
            </li>
          );
        })}
      </ul>
      {view.feed.length > 0 && (
        <ul
          className="flex flex-col gap-0.5 text-xs font-bold text-white/85"
          aria-label="Últimos acontecimentos"
        >
          {view.feed.slice(-4).map((line, i) => (
            <li key={`${i}-${line}`}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Card details (from my keep cards or the market) with an optional "Comprar". */
export function CardDetail({
  cardId,
  cost,
  affordable,
  onBuy,
  onClose,
}: {
  cardId: string;
  cost?: number;
  affordable?: boolean;
  onBuy?: () => void;
  onClose: () => void;
}) {
  const def = getCardDef(cardId);
  return (
    <Sheet title={def.name} onClose={onClose}>
      <div className="mx-auto w-52 max-w-full">
        <CardView cardId={cardId} cost={cost} />
      </div>
      <p className="text-sm font-black uppercase tracking-wide text-amber-300">
        {def.timing === "now" ? "Já (vale na hora)" : "Fixo (fica com você)"}
      </p>
      <p className="text-xl leading-snug text-white/90">{def.text}</p>
      {cost !== undefined && (
        <p className="text-lg font-black">
          <Token kind="energy" /> Custo para você: {cost}
        </p>
      )}
      {onBuy && (
        <BigButton disabled={!affordable} onClick={onBuy}>
          {affordable ? "Comprar" : "Energia insuficiente"}
        </BigButton>
      )}
    </Sheet>
  );
}

/** Local countdown that follows the server value every time it changes. */
function useCountdown(remainingMs: number): number {
  const [prev, setPrev] = useState(remainingMs);
  const [left, setLeft] = useState(remainingMs);
  if (prev !== remainingMs) {
    setPrev(remainingMs);
    setLeft(remainingMs);
  }
  useEffect(() => {
    const timer = setInterval(() => setLeft((l) => Math.max(0, l - 250)), 250);
    return () => clearInterval(timer);
  }, []);
  return left;
}

/** Full-screen "leave or stay" prompt: cannot be ignored. */
export function YieldPrompt({
  view,
  players,
  onAnswer,
}: {
  view: PlayerView;
  players: readonly PublicPlayer[];
  onAnswer: (leave: boolean) => void;
}) {
  const left = useCountdown(view.pendingYield?.remainingMs ?? YIELD_MS);
  const [answered, setAnswered] = useState(false);
  const attacker = view.pendingYield ? nameOf(players, view.pendingYield.attackerId) : "alguém";
  const answer = (leave: boolean) => {
    setAnswered(true);
    onAnswer(leave);
  };
  const waiting = answered || !view.mustYield;
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Fugir ou ficar"
      className="fixed inset-0 z-50 flex touch-manipulation flex-col items-center justify-center gap-3 bg-rose-950 p-4 text-center text-white"
    >
      <div className="flex items-center gap-4">
        {view.me && (
          <CreaturePortrait
            monsterIndex={view.me.monsterIndex}
            pose="apanha"
            className="size-32 landscape:size-24"
          />
        )}
        <div>
          <p className="text-sm font-black uppercase tracking-widest text-rose-200">
            Você apanhou!
          </p>
          <h2 className="text-3xl font-black landscape:text-2xl">{attacker} bateu em você</h2>
        </div>
      </div>
      <p className="flex items-center gap-4 text-xl font-black">
        <span>
          <Token kind="hp" /> {view.me?.hp ?? 0}/{view.me?.maxHp ?? 0}
        </span>
        <span className="tabular-nums" aria-live="off">
          <img src={ART.hourglass} alt="" className="inline h-[1.6em]" /> {secondsLeft(left)}s
        </span>
      </p>
      {waiting ? (
        <p className="text-2xl font-black" role="status">
          Aguardando os outros...
        </p>
      ) : (
        <>
          <p className="max-w-md text-sm font-bold text-white/85">
            Fugir deixa seu lugar para o atacante. Ficar mantém a posição. Se o tempo acabar, você
            fica.
          </p>
          <div className="grid w-full max-w-xl grid-cols-2 gap-3">
            <BigButton
              variant="secondary"
              className="min-h-24 text-3xl landscape:min-h-16 landscape:text-2xl"
              onClick={() => answer(true)}
            >
              <Icon name="run" /> Fugir
            </BigButton>
            <BigButton
              variant="danger"
              className="min-h-24 text-3xl landscape:min-h-16 landscape:text-2xl"
              onClick={() => answer(false)}
            >
              <Icon name="swords" /> Ficar
            </BigButton>
          </div>
        </>
      )}
    </div>
  );
}

/** "Outros monstros": everyone at the table. */
export function OthersSheet({
  view,
  meId,
  players,
  onClose,
}: {
  view: PlayerView;
  meId: string;
  players: readonly PublicPlayer[];
  onClose: () => void;
}) {
  return (
    <Sheet title="Lendas" onClose={onClose}>
      <ul className="flex flex-col gap-2">
        {view.seats.map((seat) => (
          <li
            key={seat.playerId}
            className={cn(
              "flex items-center gap-3 rounded-2xl bg-ink-2/85 p-2 ring-1 ring-white/20",
              !seat.alive && "opacity-60",
            )}
          >
            <MonsterBadge
              player={playerOf(players, seat.playerId)}
              monsterIndex={seat.monsterIndex}
              size="sm"
              pose={seat.alive ? null : "derrotada"}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-black">
                {nameOf(players, seat.playerId)}
                {seat.playerId === meId && " (você)"}
                {seat.autopilot && " · piloto automático"}
              </p>
              <p className="text-xs font-bold text-white/85">
                {seat.monsterName} · {spotLabel(seat)} · {seat.cardIds.length} carta(s) fixa(s)
              </p>
            </div>
            <div className="flex flex-col items-end text-sm font-black tabular-nums">
              <span>
                <Token kind="hp" /> {seat.hp}/{seat.maxHp}
              </span>
              <span>
                <Token kind="fame" /> {seat.fame}
              </span>
              <span>
                <Token kind="energy" /> {seat.energy}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/** End of the match: winners, my fame and the standings. */
export function FinalPanel({
  view,
  meId,
  players,
}: {
  view: PlayerView;
  meId: string;
  players: readonly PublicPlayer[];
}) {
  const won = view.winnerIds.includes(meId);
  const ranking = [...view.seats].sort((a, b) => b.fame - a.fame);
  return (
    <section
      className="flex min-h-0 flex-1 flex-col items-center gap-3 text-center landscape:overflow-y-auto"
      aria-live="polite"
    >
      <div className="flex items-end justify-center">
        {view.me && (
          <CreaturePortrait
            monsterIndex={view.me.monsterIndex}
            pose={view.me.alive ? null : "derrotada"}
            className="size-28 landscape:size-24"
          />
        )}
        {won && <img src={ART.trophy} alt="" className="h-20" />}
      </div>
      <h2 className="text-3xl font-black">{won ? "Você venceu!" : "Fim de jogo"}</h2>
      <p className="text-lg font-bold">
        {view.winnerIds.length === 1 ? "Vencedor" : "Vencedores"}:{" "}
        {view.winnerIds.map((id) => nameOf(players, id)).join(", ") || "ninguém"}
      </p>
      {view.endReason && (
        <p className="text-sm font-bold text-white/85">{REASON_TEXT[view.endReason]}</p>
      )}
      {view.me && (
        <p className="text-lg font-black">
          <Token kind="fame" /> Sua fama: {view.me.fame}
        </p>
      )}
      <ol className="flex w-full max-w-sm flex-col gap-1">
        {ranking.map((seat) => (
          <li
            key={seat.playerId}
            className="flex items-center justify-between gap-2 rounded-xl bg-ink-2/85 px-3 py-1.5 font-bold ring-1 ring-white/20"
          >
            <span className="truncate">{nameOf(players, seat.playerId)}</span>
            <span className="tabular-nums">{seat.fame}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
