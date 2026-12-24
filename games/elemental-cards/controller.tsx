"use client";

import { useEffect, useRef } from "react";
import type { ControllerViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { BigButton, Icon, InlineAvatar, PlayerAvatar, cn } from "@party-games/ui";
import { CardView, ELEMENT_LOOK } from "./card-view";
import { winsNeeded } from "./settings";
import { SetupPanel } from "./setup-panel";
import { useCountdown } from "./use-countdown";
import type { Element, Input, Outcome, PlayerView } from "./types";

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}

const OUTCOME_LOOK: Record<Outcome, { text: string; className: string }> = {
  win: { text: "Você venceu a rodada!", className: "text-emerald-300" },
  lose: { text: "Você perdeu a rodada", className: "text-rose-300" },
  draw: { text: "Empate!", className: "text-amber-300" },
};

const FINAL_TEXT = { win: "Você venceu o duelo!", lose: "Você perdeu o duelo" } as const;

const ELEMENT_COLOR: Record<Element, string> = {
  fire: "text-orange-400",
  water: "text-sky-400",
  ice: "text-cyan-200",
};

const DOT: Record<Outcome, string> = {
  win: "bg-emerald-400",
  lose: "bg-rose-500",
  draw: "bg-amber-300",
};

function Progress({ view }: { view: PlayerView }) {
  return (
    <div className="flex items-center gap-1.5" aria-label="Resultado das rodadas">
      {view.outcomes.slice(-9).map((outcome, i) => (
        <span key={i} className={cn("h-3 w-3 rounded-full", DOT[outcome])} />
      ))}
    </div>
  );
}

/** Everybody who is not fighting right now: next fight, guess and result. */
function Watching({
  view,
  me,
  players,
  sendInput,
}: Pick<ControllerViewProps<PlayerView, Input>, "view" | "me" | "players" | "sendInput">) {
  const byId = new Map<string, PublicPlayer>(players.map((p) => [p.id, p]));
  const left = useCountdown(view.phase === "bracket" ? view.remainingMs : null, view.fight);
  const fightingNow = view.fighters.some((f) => f.playerId === me.id);
  const roundWinner = view.roundWinnerId ? byId.get(view.roundWinnerId) : undefined;
  const opponent = view.nextFight?.opponentId ? byId.get(view.nextFight.opponentId) : undefined;
  return (
    <div className="flex min-h-0 w-full flex-1 touch-manipulation flex-col gap-4 overflow-y-auto p-1 text-center text-white">
      <div>
        {view.stage && <p className="text-lg font-black text-amber-300">{view.stage}</p>}
        <h2 className="text-2xl font-black">
          {fightingNow ? "Prepare-se: a próxima luta é sua!" : view.phase === "bracket" ? "Próxima luta" : "Lutando agora"}
        </h2>
        <p className="font-bold text-white/85">
          Melhor de {view.bestOf}
          {left !== null && ` · começa em ${Math.ceil(left / 1000)}s`}
        </p>
      </div>
      {view.canGuess && (
        <p className="text-xl font-black">
          <Icon name="target" /> Quem vai vencer? Dê seu palpite!
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        {view.fighters.map(({ playerId, wins }) => {
          const player = byId.get(playerId);
          const mine = view.myGuess === playerId;
          return (
            <button
              key={playerId}
              type="button"
              disabled={!view.canGuess}
              aria-pressed={mine}
              onClick={() => sendInput({ type: "guess", playerId })}
              className={cn(
                "flex min-w-0 flex-col items-center gap-1 rounded-3xl p-3 focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
                mine ? "bg-violet-700 ring-4 ring-amber-300" : "bg-ink-2/85 ring-2 ring-white/30",
              )}
            >
              {player && <PlayerAvatar player={player} size="md" />}
              <span className="max-w-full truncate text-lg font-black">{player?.name}</span>
              <span className="font-bold text-white/85">
                {wins} de {winsNeeded(view.bestOf)}
              </span>
              {mine && <span className="text-sm font-black text-amber-300">Seu palpite</span>}
            </button>
          );
        })}
      </div>
      {view.phase === "reveal" && (
        <p className="text-xl font-black text-amber-300">
          {roundWinner ? `${roundWinner.name} venceu a rodada!` : "Rodada empatada!"}
        </p>
      )}
      {!fightingNow && view.nextFight && (
        <p className="rounded-2xl bg-ink-2/85 p-3 text-lg font-bold">
          Sua próxima luta: {view.nextFight.stage},{" "}
          {opponent ? `contra ${opponent.name}` : "adversário a definir"}
        </p>
      )}
      {view.placement && <p className="text-lg font-bold">{view.placement}</p>}
      {view.guessHits > 0 && (
        <p className="font-bold text-white/85">Palpites certos: {view.guessHits}</p>
      )}
      {view.canCallFight && (
        <BigButton onClick={() => sendInput({ type: "next_fight" })}>Começar a luta</BigButton>
      )}
    </div>
  );
}

function TournamentEnd({ view }: { view: PlayerView }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
      <p className="text-3xl font-black text-amber-300">{view.placement ?? "Fim do torneio!"}</p>
      {view.guessHits > 0 && (
        <p className="text-xl font-bold text-white">Palpites certos: {view.guessHits}</p>
      )}
    </div>
  );
}

function Middle({ view }: { view: PlayerView }) {
  const left = useCountdown(view.remainingMs, `${view.fight}:${view.round}`);

  if (view.status === "final" && view.finalOutcome) {
    return (
      <p className="text-center text-3xl font-black text-amber-300">
        {FINAL_TEXT[view.finalOutcome]}
      </p>
    );
  }
  if (view.status === "reveal" && view.reveal) {
    const look = OUTCOME_LOOK[view.reveal.outcome];
    return (
      <div className="flex flex-col items-center gap-4">
        <div className="flex items-center gap-4">
          <CardView card={view.reveal.myCard} size="md" />
          <span className="text-2xl font-black text-white/80">×</span>
          <CardView card={view.reveal.opponentCard} size="md" />
        </div>
        <p className={cn("text-center text-2xl font-black", look.className)}>{look.text}</p>
      </div>
    );
  }
  if (view.status === "waiting") {
    return (
      <p className="text-center text-2xl font-black text-white/80">
        Carta jogada! Esperando o adversário…
      </p>
    );
  }
  return (
    <p className="text-center text-2xl font-black text-white">
      Escolha uma carta
      {left !== null && (
        <span className="ml-2 text-lg tabular-nums text-white/80"><Icon name="timer" /> {Math.ceil(left / 1000)}s</span>
      )}
      {view.opponentHasChosen && (
        <span className="block text-base font-bold text-amber-300">O adversário já escolheu!</span>
      )}
      {view.opponentElements && (
        <span className="mt-2 flex items-center justify-center gap-1.5 text-base font-bold text-white/85">
          Na mão do rival:
          {view.opponentElements.map((element, i) => (
            <Icon
              key={i}
              name={element}
              label={ELEMENT_LOOK[element].label}
              className={cn("text-2xl", ELEMENT_COLOR[element])}
            />
          ))}
        </span>
      )}
    </p>
  );
}

export default function ElementalCardsController({
  view,
  me,
  players,
  sendInput,
}: ControllerViewProps<PlayerView, Input>) {
  const sentRound = useRef<string | null>(null);
  const roundKey = `${view.fight}:${view.round}`;
  const opponent = players.find((p) => p.id === view.opponentId);
  const canPlay = view.status === "choosing";

  useEffect(() => {
    if (view.status === "reveal" && view.reveal?.outcome === "win") vibrate([60, 40, 60]);
  }, [view.status, roundKey, view.reveal?.outcome]);

  function handlePlay(cardId: string): void {
    if (!canPlay || sentRound.current === roundKey) return;
    sentRound.current = roundKey;
    vibrate(30);
    sendInput({ type: "play", cardId });
  }

  if (view.phase === "setup") {
    if (!view.setup) {
      return (
        <p className="m-auto text-center text-2xl font-black text-white">
          <Icon name="hourglass" /> O VIP ou a TV está montando a luta…
        </p>
      );
    }
    return (
      // Side and bottom padding: rings and the button's shadow are clipped by the scroll box.
      <div className="min-h-0 w-full flex-1 touch-manipulation overflow-y-auto px-1 pb-3 pt-1">
        <SetupPanel
          {...view.setup}
          players={players}
          onConfigure={(settings) => sendInput({ type: "configure", settings })}
          onStart={() => sendInput({ type: "start" })}
        />
      </div>
    );
  }
  if (view.phase === "final" && view.mode === "tournament") return <TournamentEnd view={view} />;
  if (view.phase === "final" && !view.finalOutcome) {
    return <p className="m-auto text-center text-2xl font-black text-white">Fim do duelo!</p>;
  }
  if (view.phase === "bracket" || view.status === "spectator") {
    return <Watching {...{ view, me, players, sendInput }} />;
  }

  return (
    <div
      className="flex min-h-0 w-full flex-1 select-none flex-col gap-3"
      style={{ touchAction: "none" }}
    >
      <div className="flex items-center justify-between text-sm font-bold text-white/85">
        <span>
          {view.stage && `${view.stage} · `}Rodada {view.round} · Melhor de {view.bestOf}
        </span>
        <Progress view={view} />
      </div>
      <div className="flex items-center justify-between text-base font-black">
        <span className="flex items-center gap-1.5" style={{ color: me.color }}>
          <InlineAvatar player={me} /> {view.wins}
        </span>
        <span className="flex items-center gap-1.5 text-white/80">
          {view.opponentWins} {opponent && <InlineAvatar player={opponent} />}
        </span>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <Middle view={view} />
      </div>
      <ul className="grid grid-cols-5 gap-1.5 pb-2">
        {view.hand.map((card) => {
          const picked = view.chosenCardId === card.id;
          return (
            // Keyed by card id: a refilled card mounts in the slot and drops in.
            <li key={card.id} className="animate-card-drop">
              <button
                type="button"
                aria-label={`Jogar ${ELEMENT_LOOK[card.element].label} ${card.value}`}
                disabled={!canPlay}
                onPointerDown={() => handlePlay(card.id)}
                className={cn(
                  "block w-full rounded-[0.9rem] transition-transform active:scale-95 disabled:opacity-50",
                  picked &&
                    "-translate-y-2 opacity-100 ring-4 ring-pop-yellow disabled:opacity-100",
                )}
                style={{ touchAction: "none", WebkitUserSelect: "none" }}
              >
                <CardView card={card} size="fill" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
