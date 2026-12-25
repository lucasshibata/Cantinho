"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ControllerViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { BigButton, Icon, InlineAvatar, PlayerAvatar, cn } from "@party-games/ui";
import { AttackStage, preloadAttackArt } from "./attack-stage";
import { ATTACKS, attackFor, attackOf, resultDelay, type AttackKind } from "./attacks";
import { CardView, ELEMENT_LOOK } from "./card-view";
import { winsNeeded } from "./settings";
import { SetupPanel } from "./setup-panel";
import { TableBackdrop } from "./table-backdrop";
import { useCountdown } from "./use-countdown";
import type { Element, Input, Outcome, PlayerView, RoundRecord } from "./types";

type Reveal = NonNullable<PlayerView["reveal"]>;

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

/** The attack of the round being shown, from the two cards. */
function revealAttack({ myCard, opponentCard, outcome }: Reveal): AttackKind | null {
  if (outcome === "draw") return null;
  return outcome === "win" ? attackOf(myCard, opponentCard) : attackOf(opponentCard, myCard);
}

/**
 * False while the attack is still playing: the score must not tell the result before it.
 * `kind` is the attack being shown; undefined outside the reveal.
 */
function useResultShown(kind: AttackKind | null | undefined, roundKey: string): boolean {
  const [shownKey, setShownKey] = useState<string | null>(null);
  useEffect(() => {
    if (kind === undefined) return;
    const timer = window.setTimeout(() => setShownKey(roundKey), resultDelay(kind));
    return () => window.clearTimeout(timer);
  }, [kind, roundKey]);
  return kind === undefined || shownKey === roundKey;
}

/** Name under a card of the attack stage. Big on purpose: the stage is shrunk to about half. */
function StageName({ children }: { children: ReactNode }) {
  return <span className="max-w-full truncate text-4xl font-black text-white">{children}</span>;
}

function Progress({ outcomes }: { outcomes: Outcome[] }) {
  return (
    <div className="flex items-center gap-1.5" aria-label="Resultado das rodadas">
      {outcomes.slice(-9).map((outcome, i) => (
        <span key={i} className={cn("h-3 w-3 rounded-full", DOT[outcome])} />
      ))}
    </div>
  );
}

/** The round of a fight between two others: the same attack as on the TV. */
function WatchingReveal({
  view,
  record,
  players,
}: {
  view: PlayerView;
  record: RoundRecord;
  players: readonly PublicPlayer[];
}) {
  const roundKey = `${view.fight}:${view.round}`;
  const kind = attackFor(record);
  const shown = useResultShown(kind, roundKey);
  const nameOf = (id: string | null) => players.find((p) => p.id === id)?.name ?? "";
  const [first, second] = record.plays;
  if (!first || !second) return null;
  const winsOf = (id: string) =>
    (view.fighters.find((f) => f.playerId === id)?.wins ?? 0) -
    (!shown && record.winnerId === id ? 1 : 0);
  const winnerIndex = record.winnerId === null ? null : record.winnerId === first.playerId ? 0 : 1;
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-3 text-center text-white">
      <div className="rounded-2xl bg-ink-2/85 px-3 py-2">
        <p className="font-black text-amber-300">
          {view.stage && `${view.stage} · `}Rodada {view.round}
        </p>
        <p className="flex items-center justify-center gap-3 text-lg font-black">
          <span className="min-w-0 flex-1 truncate text-right">{nameOf(first.playerId)}</span>
          <span className="tabular-nums">
            {winsOf(first.playerId)} × {winsOf(second.playerId)}
          </span>
          <span className="min-w-0 flex-1 truncate text-left">{nameOf(second.playerId)}</span>
        </p>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <AttackStage
          key={roundKey}
          fit
          sound={false}
          kind={kind}
          winnerIndex={winnerIndex}
          plays={[
            { card: first.card, label: <StageName>{nameOf(first.playerId)}</StageName> },
            { card: second.card, label: <StageName>{nameOf(second.playerId)}</StageName> },
          ]}
          footer={
            <>
              <p className="text-2xl font-black text-amber-300">
                {record.winnerId
                  ? `${nameOf(record.winnerId)} venceu a rodada!`
                  : "Rodada empatada!"}
              </p>
              {kind && <p className="text-base font-bold text-white/85">{ATTACKS[kind].caption}</p>}
            </>
          }
        />
      </div>
      {view.myGuess && (
        <p className="rounded-2xl bg-ink-2/85 p-2 font-bold">
          <Icon name="target" /> Seu palpite: {nameOf(view.myGuess)}
        </p>
      )}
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
  const opponent = view.nextFight?.opponentId ? byId.get(view.nextFight.opponentId) : undefined;
  return (
    <div className="flex min-h-0 w-full flex-1 touch-manipulation flex-col gap-4 overflow-y-auto p-1 text-center text-white">
      <div className="rounded-2xl bg-ink-2/85 px-3 py-2">
        {view.stage && <p className="text-lg font-black text-amber-300">{view.stage}</p>}
        <h2 className="text-2xl font-black">
          {fightingNow
            ? "Prepare-se: a próxima luta é sua!"
            : view.phase === "bracket"
              ? "Próxima luta"
              : "Lutando agora"}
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

function Middle({ view, opponentName }: { view: PlayerView; opponentName: string }) {
  const left = useCountdown(view.remainingMs, `${view.fight}:${view.round}`);

  if (view.status === "final" && view.finalOutcome) {
    return (
      <p className="text-center text-3xl font-black text-amber-300">
        {FINAL_TEXT[view.finalOutcome]}
      </p>
    );
  }
  if (view.status === "reveal" && view.reveal) {
    const { myCard, opponentCard, outcome } = view.reveal;
    const look = OUTCOME_LOOK[outcome];
    const kind = revealAttack(view.reveal);
    return (
      <AttackStage
        key={`${view.fight}:${view.round}`}
        fit
        sound={false}
        kind={kind}
        winnerIndex={outcome === "draw" ? null : outcome === "win" ? 0 : 1}
        plays={[
          { card: myCard, label: <StageName>Você</StageName> },
          { card: opponentCard, label: <StageName>{opponentName}</StageName> },
        ]}
        footer={
          <>
            <p className={cn("text-2xl font-black", look.className)}>{look.text}</p>
            {kind && <p className="text-base font-bold text-white/85">{ATTACKS[kind].caption}</p>}
          </>
        }
      />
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
        <span className="ml-2 text-lg tabular-nums text-white/80">
          <Icon name="timer" /> {Math.ceil(left / 1000)}s
        </span>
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

export default function ElementalCardsController(props: ControllerViewProps<PlayerView, Input>) {
  useEffect(preloadAttackArt, []);
  return (
    <>
      <TableBackdrop />
      <Screen {...props} />
    </>
  );
}

function Screen({ view, me, players, sendInput }: ControllerViewProps<PlayerView, Input>) {
  const sentRound = useRef<string | null>(null);
  const roundKey = `${view.fight}:${view.round}`;
  const opponent = players.find((p) => p.id === view.opponentId);
  const canPlay = view.status === "choosing";

  const resultShown = useResultShown(
    view.status === "reveal" && view.reveal ? revealAttack(view.reveal) : undefined,
    roundKey,
  );
  const outcome = view.status === "reveal" ? view.reveal?.outcome : undefined;
  const hidden = (won: Outcome) => (!resultShown && outcome === won ? 1 : 0);

  useEffect(() => {
    if (resultShown && outcome === "win") vibrate([60, 40, 60]);
  }, [resultShown, roundKey, outcome]);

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
  if (view.status === "spectator" && view.roundReveal) {
    return <WatchingReveal view={view} record={view.roundReveal} players={players} />;
  }
  if (view.phase === "bracket" || view.status === "spectator") {
    return <Watching {...{ view, me, players, sendInput }} />;
  }

  return (
    <div
      className="flex min-h-0 w-full flex-1 select-none flex-col gap-3"
      style={{ touchAction: "none" }}
    >
      <div className="rounded-2xl bg-ink-2/85 px-3 py-2">
        <div className="flex items-center justify-between text-sm font-bold text-white/85">
          <span>
            {view.stage && `${view.stage} · `}Rodada {view.round} · Melhor de {view.bestOf}
          </span>
          <Progress outcomes={resultShown ? view.outcomes : view.outcomes.slice(0, -1)} />
        </div>
        <div className="mt-1 flex items-center justify-between text-base font-black">
          <span className="flex items-center gap-1.5" style={{ color: me.color }}>
            <InlineAvatar player={me} /> {view.wins - hidden("win")}
          </span>
          <span className="flex items-center gap-1.5 text-white/80">
            {view.opponentWins - hidden("lose")} {opponent && <InlineAvatar player={opponent} />}
          </span>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <Middle view={view} opponentName={opponent?.name ?? "Rival"} />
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
