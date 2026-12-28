"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn, useEventSound } from "@party-games/ui";
import { useEffect, useState, type CSSProperties } from "react";
import { ART, gemArt, mascotArt, usePreloadArt } from "./art";
import { CardView } from "./card-view";
import { RACE_MS, RACE_PENALTY } from "./constants";
import { FLY_MS, LAND_MS, seatOffset, useDiscard, useMood, useShowTable, type Discard } from "./host-play";
import { Result } from "./host-result";
import { activeRules, modeText } from "./options-text";
import { soundFor } from "./sounds";
import { describeEvent } from "./text";
import { COLOR_THEME } from "./theme";
import { TurnClock } from "./turn-clock";
import type { HostView, SeatInfo } from "./types";

type ById = ReadonlyMap<string, PublicPlayer>;

/*
 * The arena is a 16:9 box 45em high (80em wide): its `em` follows the screen height, and all it
 * holds is measured in `em`, so 8 seats fit the same way on a 720p TV. The seats sit around the
 * rim of the table (`seatOffset`) and the discard pile is exactly in the middle, where the cards fly to.
 */
const ARENA_EM = "calc(min(48rem, 100dvh - 15rem) / 45)";
const ARENA_W = 80;
const ARENA_H = 45;

const CSS = `
@keyframes lo-fly {
  0% { transform: translate(var(--dx), var(--dy)) scale(0.25); }
  20%, 42% { transform: translate(calc(var(--dx) * 0.7), calc(var(--dy) * 0.66)) scale(0.72) rotate(-5deg); }
  88% { transform: scale(1.1) rotate(3deg); }
  100% { transform: none; }
}
@keyframes lo-puff {
  0%, 82% { opacity: 0; transform: scale(0.6); }
  88% { opacity: 1; }
  100% { opacity: 0; transform: scale(1.5); }
}
@keyframes lo-tap { 50% { transform: translateY(-1.2em); } }
.lo-fly { animation: lo-fly ${FLY_MS}ms ease-in-out both; }
.lo-puff { animation: lo-puff ${FLY_MS + 250}ms ease-out both; }
.lo-tap { animation: lo-tap 0.5s ease-in-out infinite; }
`;

function seatSpot(index: number, count: number): { left: string; top: string } {
  const { x, y } = seatOffset(index, count);
  return { left: `${50 + x}%`, top: `${50 + y}%` };
}

function Seat({
  seat,
  player,
  showPoints,
  tapOrder,
  throwing,
}: {
  seat: SeatInfo;
  player: PublicPlayer | undefined;
  showPoints: boolean;
  /** Race of the 9: place in the order of the taps, 0 while missing, null without a race. */
  tapOrder: number | null;
  /** Its card is on the way to the table. */
  throwing: boolean;
}) {
  return (
    <div
      className={cn(
        "relative flex w-[14em] items-center gap-[0.7em] rounded-[1em] p-[0.6em] ring-[0.15em] ring-ink transition duration-200",
        tapOrder ? "bg-emerald-700 text-white" : seat.isTurn ? "bg-pop-yellow text-ink" : "bg-ink-2 text-white",
        throwing && "scale-110 ring-[0.35em] ring-white",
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

/** False while the card of `discard` is in the air. */
function useLanded(discard: Discard | null): boolean {
  const seq = discard?.play?.seq ?? null;
  const [landed, setLanded] = useState(seq);
  useEffect(() => {
    const timer = setTimeout(() => setLanded(seq), LAND_MS);
    return () => clearTimeout(timer);
  }, [seq]);
  return landed === seq;
}

function Center({ view, discard, landed, byId }: { view: HostView; discard: Discard | null; landed: boolean; byId: ById }) {
  // The color of the table only changes when the card gets there.
  const under = discard?.under ?? null;
  const color = !landed && under ? under.color : view.activeColor;
  const theme = COLOR_THEME[color];
  const play = discard?.play ?? null;
  const author = play ? byId.get(play.playerId) : undefined;
  const from = seatOffset(play ? view.seats.findIndex((s) => s.playerId === play.playerId) : 0, view.seats.length);
  const flight = { "--dx": `${(from.x / 100) * ARENA_W}em`, "--dy": `${(from.y / 100) * ARENA_H}em` } as CSSProperties;
  const middle = "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2";
  return (
    <>
      <img src={ART.table} alt="" className={cn(middle, "w-[62em] max-w-none")} />
      <div
        className={cn(middle, "flex h-[19em] w-[42em] items-center justify-between rounded-[2em] px-[3em] transition-colors duration-300")}
        style={{ background: theme.fill, color: theme.ink }}
      >
        <div className="relative flex w-[8em] flex-col items-center gap-[0.25em]">
          <CardView card={null} width="7em" className={cn(view.race && "animate-bounce")} />
          <span className="text-[1.5em] font-black tabular-nums">{view.drawCount}</span>
          {view.race && <img src={ART.hand} alt="" className="lo-tap absolute -top-[5em] w-[5em]" />}
        </div>
        <div key={color} className="flex w-[8em] animate-pop-in flex-col items-center gap-[0.5em] text-center">
          <img src={gemArt(color)} alt="" className="size-[7em] object-contain" />
          <span className="text-[1.75em] font-black">{theme.name}</span>
        </div>
      </div>
      {/* Above the seats: the card starts over one of them. */}
      <div className={cn(middle, "z-10 h-[15em] w-[10em]")}>
        {under && !landed && <CardView card={under.card} width="10em" chosen={under.color} className="absolute inset-0" />}
        {play && <img key={`puff-${play.seq}`} src={ART.smoke} alt="" className="lo-puff absolute -left-[5em] -top-[1.5em] w-[20em] max-w-none" />}
        {discard && (
          <span key={play?.seq ?? discard.top.id} className={cn("absolute inset-0 block", play ? "lo-fly" : "animate-pop-in")} style={play ? flight : undefined}>
            <CardView card={discard.top} width="10em" chosen={view.activeColor} />
          </span>
        )}
        {play && author && landed && (
          <span
            key={`author-${play.seq}`}
            className="absolute left-1/2 top-[14.4em] -translate-x-1/2"
          >
            <span className="flex max-w-[10em] animate-pop-in items-center gap-[0.35em] rounded-full bg-ink-2 px-[0.6em] py-[0.15em] text-[1.35em] font-black text-white ring-2 ring-white">
              <InlineAvatar player={author} />
              <span className="truncate">{author.name}</span>
            </span>
          </span>
        )}
      </div>
      <div className="absolute left-1/2 top-[7.7em] flex -translate-x-1/2 items-center gap-[0.6em] whitespace-nowrap text-[1.25em] font-black">
        <span className="flex items-center gap-[0.5em]">
          <img src={ART.direction} alt="" className={cn("w-[1.8em] transition-transform duration-500", view.direction === -1 && "-scale-x-100")} />
          {view.direction === 1 ? "Sentido horário" : "Sentido anti-horário"}
        </span>
        {view.pending && (
          <span className="animate-pop-in rounded-full bg-rose-600 px-[0.8em] py-[0.1em]" key={`${view.turnSeq}-${view.pending.count}`}>
            {view.options.stack ? "Acumulado: " : "Compra: "}+{view.pending.count}
          </span>
        )}
      </div>
    </>
  );
}

/** The raccoon beside the table, with a word over it when something striking happens. */
function Mascot({ view }: { view: HostView }) {
  const mood = useMood(view.log);
  const pose = view.race ? "tapa" : (mood?.pose ?? "acena");
  return (
    <div aria-hidden className="pointer-events-none absolute bottom-0 left-0 z-10 w-[15em]" style={{ fontSize: ARENA_EM }}>
      {mood && (
        <div key={mood.key} style={{ animationDelay: `${mood.delayMs}ms` }} className="relative -mb-[0.5em] grid w-[12em] animate-pop-in place-items-center">
          <img src={mood.good ? ART.goodBurst : ART.badBurst} alt="" className="w-full" />
          <span className="absolute -rotate-6 rounded-[0.4em] bg-[#fff6e0] px-[0.3em] py-[0.15em] text-[1.8em] leading-none text-ink">{mood.word}</span>
        </div>
      )}
      <img src={mascotArt(pose)} alt="" className="w-full" />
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
      <div className="flex items-end gap-6">
        <img src={mascotArt("acena")} alt="" className="h-44" />
        <p className="relative grid h-44 place-items-center">
          <img src={ART.sign} alt="" className="h-44" />
          <span className="absolute w-52 text-balance text-3xl leading-tight text-pop-yellow">{modeText(view.options)}</span>
        </p>
      </div>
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

  usePreloadArt();
  const discard = useDiscard(view);
  const landed = useLanded(discard);
  const showTable = useShowTable(view.phase);

  if (!showTable) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center py-4 text-white">
        {view.phase === "setup" ? <Setup view={view} /> : <Result view={view} byId={byId} />}
      </div>
    );
  }
  const points = view.options.mode === "points";
  const flying = landed ? null : discard?.play?.playerId;
  const turnName = view.turnId ? (byId.get(view.turnId)?.name ?? "Jogador") : "";
  return (
    <div className="relative flex flex-1 flex-col items-center justify-center gap-2 text-white">
      <style>{CSS}</style>
      <div className="flex w-full max-w-4xl items-center gap-6 text-3xl font-black">
        {view.race ? (
          <>
            <span className="animate-pop-in rounded-full bg-rose-600 px-5 py-1">
              Toquem no monte! O último compra {RACE_PENALTY}
            </span>
            <TurnClock remainingMs={view.race.remainingMs} totalMs={RACE_MS} turnSeq={`race-${view.turnSeq}`} className="flex-1" />
          </>
        ) : view.phase !== "playing" ? (
          <span className="flex-1 text-center">Fim da rodada!</span>
        ) : (
          <>
            <span className="max-w-md truncate">Vez de {turnName}</span>
            <img src={ART.hourglass} alt="" className="-mr-3 h-10" />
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
        <Center view={view} discard={discard} landed={landed} byId={byId} />
        {view.seats.map((seat, i) => (
          <div key={seat.playerId} className="absolute -translate-x-1/2 -translate-y-1/2" style={seatSpot(i, view.seats.length)}>
            <Seat throwing={flying === seat.playerId} seat={seat} player={byId.get(seat.playerId)} showPoints={points} tapOrder={view.race && !seat.removed ? view.race.tappedIds.indexOf(seat.playerId) + 1 : null} />
          </div>
        ))}
      </div>
      <Log view={view} byId={byId} />
      <Mascot view={view} />
    </div>
  );
}
