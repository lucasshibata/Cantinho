"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn, useEventSound } from "@party-games/ui";
import { CardView } from "./card-view";
import { RACE_MS, RACE_PENALTY } from "./constants";
import { Result } from "./host-result";
import { activeRules, modeText } from "./options-text";
import { soundFor } from "./sounds";
import { describeEvent } from "./text";
import { COLOR_THEME, ColorShape } from "./theme";
import { TurnClock } from "./turn-clock";
import type { HostView, SeatInfo } from "./types";

type ById = ReadonlyMap<string, PublicPlayer>;

/*
 * Seats sit on an ellipse around the table, in turn order (clockwise), starting at the bottom.
 * Radii are % of the arena, a 16:9 box 45em high: its `em` follows the screen height, and all it
 * holds is measured in `em`, so 8 seats fit the same way on a 720p TV.
 */
const ARENA_EM = "calc(min(48rem, 100dvh - 15rem) / 45)";
const SEAT_RX = 42;
const SEAT_RY = 40;

function seatSpot(index: number, count: number): { left: string; top: string } {
  const angle = Math.PI / 2 + (index * 2 * Math.PI) / Math.max(1, count);
  return { left: `${50 + SEAT_RX * Math.cos(angle)}%`, top: `${50 + SEAT_RY * Math.sin(angle)}%` };
}

function Seat({
  seat,
  player,
  showPoints,
  tapOrder,
}: {
  seat: SeatInfo;
  player: PublicPlayer | undefined;
  showPoints: boolean;
  /** Race of the 9: place in the order of the taps, 0 while missing, null without a race. */
  tapOrder: number | null;
}) {
  return (
    <div
      className={cn(
        "relative flex w-[14em] items-center gap-[0.7em] rounded-[1em] p-[0.6em] transition-colors",
        tapOrder ? "bg-emerald-700 text-white" : seat.isTurn ? "bg-pop-yellow text-ink" : "bg-ink-2/90 text-white",
        seat.removed && "opacity-40",
      )}
    >
      {player ? <InlineAvatar player={player} className={cn("text-[2.5em]", !player.connected && "opacity-40 grayscale")} /> : <Icon name="exit" className="text-[2.25em]" />}
      <div className="min-w-0 flex-1 leading-tight">
        <div className="truncate text-[1.5em] font-black">{player?.name ?? "Saiu"}</div>
        {seat.removed ? (
          <div className="text-[1.15em] font-bold">fora da partida</div>
        ) : (
          <div className="flex items-center gap-[0.3em] text-[1.25em] font-bold tabular-nums">
            <Icon name="layers" /> {seat.cardCount}
            {showPoints && <span className="ml-[0.2em]">· {seat.points} pts</span>}
            {player && !player.connected && <Icon name="plug" label="Sem conexão" className="ml-[0.2em]" />}
          </div>
        )}
      </div>
      {tapOrder !== null && tapOrder > 0 && (
        <span className="absolute -left-[0.5em] -top-[0.7em] animate-pop-in rounded-full bg-white px-[0.6em] py-[0.15em] text-[1.35em] font-black text-emerald-800">
          {tapOrder}º
        </span>
      )}
      {seat.called && (
        <span className="absolute -right-[0.5em] -top-[0.7em] animate-pop-in rounded-full bg-rose-600 px-[0.6em] py-[0.15em] text-[1.35em] font-black text-white ring-2 ring-white">
          Last!
        </span>
      )}
    </div>
  );
}

function Center({ view }: { view: HostView }) {
  const theme = COLOR_THEME[view.activeColor];
  return (
    <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-[0.7em]">
      <div className="flex items-center gap-[1.5em] rounded-[2em] p-[1.25em]" style={{ background: theme.fill, color: theme.ink }}>
        <div className="flex flex-col items-center gap-[0.25em]">
          <CardView card={null} width="7em" className={cn(view.race && "animate-bounce")} />
          <span className="text-[1.25em] font-black tabular-nums">{view.drawCount}</span>
        </div>
        <span key={view.top?.id} className="block animate-pop-in">
          {view.top && <CardView card={view.top} width="10em" chosen={view.activeColor} />}
        </span>
        <div className="flex w-[8em] flex-col items-center gap-[0.5em] text-center">
          <ColorShape color={view.activeColor} className="text-[4.5em]" />
          <span className="text-[1.5em] font-black">{theme.name}</span>
        </div>
      </div>
      <div className="flex items-center gap-[0.6em] whitespace-nowrap text-[1.25em] font-black">
        <span className="rounded-full bg-ink-2/90 px-[0.8em] py-[0.3em]">
          <Icon name="reroll" className={cn("transition-transform duration-500", view.direction === -1 && "-scale-x-100")} />{" "}
          {view.direction === 1 ? "Sentido horário" : "Sentido anti-horário"}
        </span>
        {view.pending && (
          <span className="animate-pop-in rounded-full bg-rose-600 px-[0.8em] py-[0.3em]" key={`${view.turnSeq}-${view.pending.count}`}>
            {view.options.stack ? "Acumulado: " : "Compra: "}+{view.pending.count}
          </span>
        )}
      </div>
    </div>
  );
}

function Log({ view, byId }: { view: HostView; byId: ById }) {
  const nameOf = (id: string) => byId.get(id)?.name ?? "Jogador";
  const lines = view.log.flatMap(({ seq, event }) => {
    const text = describeEvent(event, nameOf);
    return text ? [{ seq, text }] : [];
  });
  return (
    <ul className="flex h-9 items-center justify-center gap-3 text-xl font-bold" aria-live="polite">
      {lines.slice(-2).map((line, i, all) => (
        <li key={line.seq} className={cn("whitespace-nowrap rounded-full bg-ink-2/90 px-4 py-1", i < all.length - 1 && "opacity-60")}>
          {line.text}
        </li>
      ))}
    </ul>
  );
}

function Setup({ view }: { view: HostView }) {
  const rules = activeRules(view.options);
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <h2 className="text-5xl font-black">O VIP está escolhendo as regras</h2>
      <p className="rounded-2xl bg-ink-2/85 px-6 py-3 text-3xl text-pop-yellow">{modeText(view.options)}</p>
      {rules.length === 0 ? (
        <p className="text-3xl">Nenhuma regra extra por enquanto</p>
      ) : (
        <ul className="grid max-w-[96rem] grid-cols-2 gap-2 text-left 2xl:gap-3">
          {rules.map((r) => (
            <li key={r.label} className="rounded-2xl bg-ink-2/85 px-5 py-2">
              <span className="block text-2xl leading-tight text-pop-yellow 2xl:text-3xl">{r.label}</span>
              <span className="block text-xl leading-tight 2xl:text-2xl">{r.hint}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function LastOneHost({ view, players, lastEvent }: HostViewProps<HostView>) {
  useEventSound(lastEvent, soundFor);
  const byId = new Map(players.map((p) => [p.id, p]));

  if (view.phase !== "playing") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center py-4 text-white">
        {view.phase === "setup" ? <Setup view={view} /> : <Result view={view} byId={byId} />}
      </div>
    );
  }
  const points = view.options.mode === "points";
  const turnName = view.turnId ? (byId.get(view.turnId)?.name ?? "Jogador") : "";
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 text-white">
      <div className="flex w-full max-w-4xl items-center gap-6 text-3xl font-black">
        {view.race ? (
          <>
            <span className="animate-pop-in rounded-full bg-rose-600 px-5 py-1">
              Toquem no monte! O último compra {RACE_PENALTY}
            </span>
            <TurnClock remainingMs={view.race.remainingMs} totalMs={RACE_MS} turnSeq={`race-${view.turnSeq}`} className="flex-1" />
          </>
        ) : (
          <>
            <span className="max-w-md truncate">Vez de {turnName}</span>
            <TurnClock remainingMs={view.turnRemainingMs} turnSeq={view.turnSeq} className="flex-1" />
          </>
        )}
        {points && (
          <span className="text-xl">
            Rodada {view.round} · meta {view.options.target}
          </span>
        )}
      </div>
      <div className="relative aspect-[16/9] h-[45em]" style={{ fontSize: ARENA_EM }}>
        <Center view={view} />
        {view.seats.map((seat, i) => (
          <div key={seat.playerId} className="absolute -translate-x-1/2 -translate-y-1/2" style={seatSpot(i, view.seats.length)}>
            <Seat seat={seat} player={byId.get(seat.playerId)} showPoints={points} tapOrder={view.race && !seat.removed ? view.race.tappedIds.indexOf(seat.playerId) + 1 : null} />
          </div>
        ))}
      </div>
      <Log view={view} byId={byId} />
    </div>
  );
}
