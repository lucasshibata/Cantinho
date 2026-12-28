"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { ART, mascotArt, panelFrame, poseFor, usePreloadArt } from "./art";
import { PLANET, PORTAL, type Position } from "./board";
import { Board } from "./board-view";
import { useDie } from "./dice";
import { Ranking, winnerTitle } from "./ranking";
import { ShipArt } from "./ship";
import { Space } from "./space";
import { OPTIONS, describeOutcome, type Notice } from "./text";
import { THEME } from "./theme";
import { TurnClock } from "./turn-clock";
import type { HostView, SeatInfo } from "./types";
import { useFlight } from "./use-flight";
import { useGameSounds } from "./use-game-sounds";

/** The board takes the height the shell leaves; the panels share the rest of the width. */
const BOARD_SIZE = "min(100dvh - 9rem, 56vw)";

function Count({ label, value }: { label: string; value: number }) {
  return (
    <span className="flex flex-1 flex-col items-center rounded-xl bg-ink/70 py-1 leading-none text-white">
      <span className="text-4xl tabular-nums">{value}</span>
      <span className="whitespace-nowrap text-lg">{label}</span>
    </span>
  );
}

function Panel({ seat, player, isTurn }: { seat: SeatInfo | undefined; player: PublicPlayer | undefined; isTurn: boolean }) {
  // Empty corner (2 or 3 players): keeps the column balanced.
  if (!seat) {
    return (
      <div className="grid h-44 place-items-center">
        <img src={ART.asteroid} alt="" className="h-28 opacity-70" />
      </div>
    );
  }
  const theme = THEME[seat.position];
  const count = (test: (p: number) => boolean) => seat.ships.filter(test).length;
  return (
    <section
      className={cn("flex h-44 flex-col justify-between rounded-3xl border-8 p-3 transition-colors", isTurn ? "bg-pop-yellow text-ink" : "bg-ink-2/90 text-white", seat.removed && "opacity-50")}
      style={{ borderColor: theme.main }}
    >
      <div className="flex items-center gap-3 text-3xl">
        <ShipArt position={seat.position} className="size-14 shrink-0" />
        {player && <InlineAvatar player={player} className={cn(!player.connected && "opacity-40 grayscale")} />}
        <span className="min-w-0 flex-1 truncate">{player?.name ?? "Saiu"}</span>
        {player && !player.connected && <Icon name="plug" label="Sem conexão" />}
        {seat.place !== null && <span className="shrink-0 rounded-full bg-emerald-600 px-3 text-white">{seat.place}º</span>}
      </div>
      {seat.removed ? (
        <p className="text-2xl">Fora da partida</p>
      ) : (
        <div className="flex gap-2">
          <Count label="Planeta" value={count((p) => p === PLANET)} />
          <Count label="Em jogo" value={count((p) => p !== PLANET && p !== PORTAL)} />
          <Count label="Portal" value={count((p) => p === PORTAL)} />
        </div>
      )}
    </section>
  );
}

const TONES: Readonly<Record<Notice["tone"], string>> = {
  good: "bg-emerald-700",
  bad: "bg-rose-700",
  plain: "bg-ink-3",
};

function NoticeBox({ notice, extra, seq }: { notice: Notice | null; extra: boolean; seq: number }) {
  if (!notice) return null;
  return (
    <div key={seq} className={cn("w-full animate-pop-in rounded-3xl p-5 text-center text-white", TONES[notice.tone])} role="status">
      <p className="text-balance text-5xl leading-none">{notice.title}</p>
      <p className="mt-2 text-balance text-2xl leading-tight">{notice.detail}</p>
      {extra && (
        <p className="mt-3 inline-block rounded-full bg-pop-yellow px-4 py-1 text-2xl text-ink">
          <Icon name="dice" /> Lança de novo!
        </p>
      )}
    </div>
  );
}

function Setup({ view }: { view: HostView }) {
  return (
    <div className="flex flex-1 items-center justify-center gap-12">
      <Space />
      <div style={{ width: `calc((${BOARD_SIZE}) * 0.85)` }}>
        <Board seats={view.seats} />
      </div>
      <div className="flex max-w-2xl flex-col gap-4">
        <div className="flex items-end gap-5">
          <img src={mascotArt("acena")} alt="" className="h-44" />
          <h2 className="mb-6 text-balance text-5xl">O VIP está escolhendo as regras</h2>
        </div>
        <ul className="flex flex-col gap-3">
          {OPTIONS.map(({ key, label, hint }) => {
            const on = view.options[key];
            return (
              <li key={key} className={cn("flex items-center gap-4 rounded-2xl px-5 py-3", on ? "bg-emerald-700" : "bg-ink-2/85")}>
                <Icon name={on ? "check" : "close"} label={on ? "Ligada" : "Desligada"} className={cn("shrink-0 text-4xl", !on && "opacity-40")} />
                <span>
                  <span className="block text-3xl leading-tight">{label}</span>
                  <span className="block text-2xl leading-tight text-white/90">{hint}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export default function RotaEstelarHost({ view, players }: HostViewProps<HostView>) {
  const flight = useFlight(view);
  const { tray, flying } = useDie(view);
  useGameSounds(view, flight);
  usePreloadArt();

  if (view.phase === "setup") return <Setup view={view} />;
  if (view.phase === "final") {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-8">
        <Space />
        <div className="flex items-center gap-8">
          <div className="relative">
            <img src={ART.sparkles} alt="" className="absolute -left-[15%] -top-[15%] size-[130%] max-w-none animate-pop-in object-contain" />
            <img src={mascotArt("campea")} alt="" className="relative h-64" />
          </div>
          <h2 className="animate-pop-in text-center text-7xl text-pop-yellow">{winnerTitle(view, players)}</h2>
        </div>
        <div className="w-full text-4xl">
          <Ranking view={view} players={players} />
        </div>
      </div>
    );
  }

  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? "Jogador";
  const turn = view.seats.find((s) => s.playerId === view.turnId);
  const { outcome } = view;
  const notice = view.phase === "show" && flight.landed && outcome ? describeOutcome(outcome, nameOf) : null;
  const panel = (position: Position) => {
    // The counts follow the ships on the screen, not the server.
    const seat = flight.seats.find((s) => s.position === position) ?? view.seats.find((s) => s.position === position);
    return <Panel seat={seat} player={players.find((p) => p.id === seat?.playerId)} isTurn={turn?.position === position} />;
  };
  const turnPlayer = players.find((p) => p.id === view.turnId);
  const pose = poseFor(view, flight.landed, turnPlayer?.connected === false);
  const prompt = view.phase === "roll" ? "Lance o dado!" : view.phase === "choose" ? "Escolha a nave!" : "";
  return (
    <div className="flex flex-1 items-center justify-center gap-5">
      <Space />
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-4" style={{ height: `calc(${BOARD_SIZE})` }}>
        {panel(0)}
        <section className="flex flex-col items-center gap-3 text-white" style={panelFrame("2.25rem")} aria-label="Vez">
          <p className="max-w-full truncate text-3xl">Vez de {nameOf(view.turnId ?? "")}</p>
          {tray("text-[7rem]")}
          <p className="h-8 text-2xl text-pop-yellow">{flying ? "" : prompt}</p>
          <div className={cn("flex w-full items-center gap-3", view.remainingMs === null && "invisible")}>
            <img src={ART.hourglass} alt="" className="h-11" />
            <TurnClock remainingMs={view.remainingMs} stepSeq={view.stepSeq} className="flex-1 text-3xl" />
          </div>
        </section>
        {panel(3)}
      </div>
      <div className="shrink-0" style={{ width: `calc(${BOARD_SIZE})` }}>
        <Board seats={flight.seats} moving={flight.moving} burst={flight.burst} moves={view.moves} movesOf={turn?.position} field={view.options.field} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-4" style={{ height: `calc(${BOARD_SIZE})` }}>
        {panel(1)}
        <div className="flex min-h-0 flex-1 flex-col items-center justify-end gap-3">
          <NoticeBox notice={notice} extra={outcome?.extra ?? false} seq={outcome?.seq ?? 0} />
          {/* Beside the board: it points back at it. */}
          <img src={mascotArt(pose)} alt="" className={cn("h-52 shrink-0", pose === "aponta" && "-scale-x-100")} />
        </div>
        {panel(2)}
      </div>
    </div>
  );
}
