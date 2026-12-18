"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { BigButton, Icon, Toast, cn } from "@party-games/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { Hand, matchingOption } from "./controller-hand";
import { FORGOTTEN_CARD_URL } from "./card-view";
import { AbsentBanner } from "./host-absent";
import { RulesSheet } from "./rules-sheet";
import type { Input, PlayerView } from "./types";
import { isGameEvent } from "./types";
import { ValuePicker } from "./value-picker";

type Props = ControllerViewProps<PlayerView, Input>;

/**
 * Action buttons: a bit shorter on a phone lying down, where height is scarce. `!` because BigButton
 * brings `min-h-14 py-4` and `cn` does not drop conflicting classes (the min-height used to win,
 * leaving "Finalizar turno" taller than the square "Comprar").
 */
const COMPACT = "min-h-0! py-0! h-14 landscape:h-12 landscape:text-lg";

/*
 * Card width for every phone (the art is 226x322, so height = width / 0.7). The whole hand of 6
 * must fit with no scrollbar: the fan overlaps 38% of each card, so 6 cards are ~4.1 cards wide,
 * plus ~0.2 for the buttons' padding (4.3).
 * Landscape (the way this game is played on a phone): the hand column is the screen minus the info
 * column (--dob-aside) and ~5rem of shell padding, gaps and edges; the height left under the shell's
 * "Sair" bar and the action buttons is ~11rem less than the screen.
 * That gives ~74px on a 568x320 phone, ~115px on 800x360 and ~142px on 932x430.
 * Portrait (tablets, desktop windows): by the width.
 */
const CSS = `
.dob-ctl { --dob-aside: clamp(10.5rem, 28vw, 15rem); --dob-card: clamp(52px, min(calc((100dvh - 11rem) * 0.7), calc((100vw - var(--dob-aside) - 5rem) / 4.3)), 150px); }
@media (orientation: portrait) { .dob-ctl { --dob-card: clamp(56px, calc((100vw - 3rem) / 4.3), 140px); } }
/* Fan: overlap 38% of a card, or more when the hand column is narrower than expected, so the hand
   always fits its column with no scrollbar (100cqw = the hand box, --n = cards, 4px = button padding). */
.dob-fan > * + * { margin-left: min(calc(var(--dob-card) * -0.38), calc((100cqw - var(--n) * (var(--dob-card) + 4px)) / max(var(--n) - 1, 1))); }
`;

/** Height of the action row: every button in it has exactly this height. */
const ROW_H = "h-14 landscape:h-12";

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}

function Toggle({
  label,
  hint,
  on,
  onChange,
}: {
  label: string;
  hint: string;
  on: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={cn(
        "flex min-h-16 w-full touch-manipulation items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left ring-2",
        on ? "bg-emerald-600 text-white ring-white/60" : "bg-ink-2/85 text-white ring-white/30",
      )}
    >
      <span>
        <span className="block text-xl font-black">{label}</span>
        <span className="block text-sm font-semibold text-white/90">{hint}</span>
      </span>
      <span className="text-lg font-black">{on ? "LIGADO" : "DESLIGADO"}</span>
    </button>
  );
}

function Setup({ view, sendInput }: { view: PlayerView; sendInput: Props["sendInput"] }) {
  if (!view.canConfigure) {
    return (
      <p className="py-10 text-center text-2xl font-black text-white">
        O VIP está escolhendo as opções…
      </p>
    );
  }
  const { options } = view;
  return (
    <div className="flex flex-col gap-3">
      <Toggle
        label="Compra automática"
        hint="A mão se completa sozinha e some o Ops! Esqueci!"
        on={options.autoDraw}
        onChange={(autoDraw) =>
          sendInput({ type: "set_options", options: { ...options, autoDraw } })
        }
      />
      <Toggle
        label="Partida longa"
        hint="Tantas rodadas quanto jogadores (em vez de 3)"
        on={options.longMatch}
        onChange={(longMatch) =>
          sendInput({ type: "set_options", options: { ...options, longMatch } })
        }
      />
      <BigButton onClick={() => sendInput({ type: "start" })}>Começar</BigButton>
    </div>
  );
}

function RoundEnd({
  view,
  me,
  sendInput,
}: {
  view: PlayerView;
  me: Props["me"];
  sendInput: Props["sendInput"];
}) {
  const line = view.lastResult?.lines.find((l) => l.playerId === me.id);
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-center text-3xl font-black text-amber-300">
        Fim da rodada {view.lastResult?.round}
      </h2>
      {line ? (
        <dl className="grid grid-cols-2 gap-2 rounded-2xl bg-ink-2/85 p-4 text-lg font-bold text-white">
          <dt>Cartas na pilha</dt>
          <dd className="text-right tabular-nums">{line.pileCount}</dd>
          <dt>Posição</dt>
          <dd className="text-right">
            {line.position}º{line.tied && " (empate)"}
          </dd>
          <dt>Pontos da posição</dt>
          <dd className="text-right tabular-nums">{line.positionPoints}</dd>
          <dt>Ops! Esqueci!</dt>
          <dd className="text-right tabular-nums">{line.forgottenPenalty}</dd>
          <dt className="text-xl font-black">Total da rodada</dt>
          <dd className="text-right text-xl font-black tabular-nums text-amber-300">
            {line.total}
          </dd>
          <dt>Acumulado</dt>
          <dd className="text-right tabular-nums">{view.myPoints}</dd>
        </dl>
      ) : (
        <p className="text-center text-lg font-bold text-white/85">
          Você não participou desta rodada.
        </p>
      )}
      <BigButton onClick={() => sendInput({ type: "next_round" })}>Próxima rodada</BigButton>
    </div>
  );
}

export default function DobradinhaController({ view, me, players, sendInput, lastEvent }: Props) {
  const [rulesOpen, setRulesOpen] = useState(false);
  const [picker, setPicker] = useState<number[] | null>(null);
  const [dismissedKey, setDismissedKey] = useState<number | null>(null);

  const turnKey = `${view.round}-${view.myTurn}-${view.turnStep}`;
  const [sel, setSel] = useState<{ key: string; ids: string[] }>({ key: turnKey, ids: [] });
  if (sel.key !== turnKey) setSel({ key: turnKey, ids: [] });
  const handIds = new Set(view.hand.map((c) => c.id));
  const selected = sel.ids.filter((id) => handIds.has(id));

  const nameOf = (id: string | null): string => players.find((p) => p.id === id)?.name ?? "jogador";

  // Vibrate only when the turn becomes mine.
  const wasMyTurn = useRef(false);
  useEffect(() => {
    if (view.myTurn && !wasMyTurn.current) vibrate([120, 60, 120]);
    wasMyTurn.current = view.myTurn;
  }, [view.myTurn]);

  // Took the "Ops! Esqueci!" card: read from the view (the event may be followed by others).
  const hadForgotten = useRef(view.hasForgotten);
  useEffect(() => {
    if (view.hasForgotten && !hadForgotten.current) vibrate([300]);
    hadForgotten.current = view.hasForgotten;
  }, [view.hasForgotten]);

  const toast =
    lastEvent &&
    isGameEvent(lastEvent.event) &&
    lastEvent.event.type === "rejected" &&
    lastEvent.event.playerId === me.id
      ? { key: lastEvent.key, message: lastEvent.event.message }
      : null;
  const dismissToast = useCallback(() => setDismissedKey(toast?.key ?? null), [toast?.key]);

  const toggle = (id: string) => {
    setSel((prev) => {
      const ids = prev.ids.filter((x) => handIds.has(x));
      if (ids.includes(id)) return { ...prev, ids: ids.filter((x) => x !== id) };
      return { ...prev, ids: ids.length >= 2 ? [id] : [...ids, id] };
    });
  };

  const canPlay = view.myTurn && view.turnStep === "act";
  const option = canPlay ? matchingOption(view.playOptions, selected) : null;

  const play = () => {
    if (!option) return;
    if (option.wildValues.length > 0) setPicker(option.wildValues);
    else sendInput({ type: "play", cardIds: option.cardIds });
  };

  // No warning before ending the turn without drawing: forgetting is part of the game.
  const endTurn = () => sendInput({ type: "end_turn" });

  const inGame = view.phase === "playing";
  const highlight = view.myTurn && inGame;
  const refill = view.myTurn && view.turnStep === "refill";

  const topBar = (
    <header className="flex items-center justify-between gap-2">
      <div className="text-sm font-black uppercase tracking-wider text-white/85">
        {view.round > 0 ? `Rodada ${view.round}/${view.totalRounds}` : "Dobradinha"}
      </div>
      <button
        type="button"
        onClick={() => setRulesOpen(true)}
        className="inline-flex min-h-10 touch-manipulation items-center gap-2 rounded-full bg-ink-3/90 px-3 text-sm font-black ring-2 ring-white/30"
      >
        <Icon name="question" /> Como jogar
      </button>
    </header>
  );

  const stat = (label: string, value: string | number, accent = false) => (
    <div className="rounded-xl bg-ink-3/90 px-1 py-1.5">
      <div className="text-[0.65rem] font-bold uppercase text-white/85">{label}</div>
      <div className={cn("text-3xl font-black leading-tight tabular-nums landscape:text-2xl", accent && "text-amber-300")}>
        {value}
      </div>
    </div>
  );

  return (
    <div
      className={cn(
        // The room shell gives a fixed-height box: scroll inside it instead of cutting content.
        "dob-ctl flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-1 text-white touch-manipulation",
        inGame && "landscape:overflow-hidden",
      )}
    >
      <style>{CSS}</style>
      {/* The game covers the whole screen (no forest photo behind): a flat backdrop painted right
          above `body::before`, green on my turn. */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none fixed inset-0 transition-colors duration-500",
          highlight ? "bg-emerald-900" : "bg-ink-2",
        )}
        style={{ zIndex: -1 }}
      />

      {!inGame && topBar}

      {view.spectator && (
        <p className="rounded-2xl bg-ink-3/90 p-4 text-center text-xl font-black">
          <Icon name="eye" /> Você está assistindo esta partida.
        </p>
      )}

      {view.phase === "setup" && !view.spectator && <Setup view={view} sendInput={sendInput} />}
      {view.phase === "round_end" && !view.spectator && (
        <RoundEnd view={view} me={me} sendInput={sendInput} />
      )}
      {view.phase === "final" && (
        <p className="py-8 text-center text-3xl font-black text-amber-300">
          {view.winnerIds.includes(me.id) ? "Você venceu!" : "Fim da partida!"}
        </p>
      )}

      {inGame && (
        // Portrait: one column. Landscape: info on the left, hand and buttons on the right.
        <div className="flex min-h-0 flex-1 flex-col gap-3 landscape:flex-row">
          <aside className="flex flex-col gap-2 p-1 landscape:min-h-0 landscape:w-[var(--dob-aside)] landscape:shrink-0 landscape:overflow-y-auto">
            {topBar}
            <section className="grid grid-cols-3 gap-1.5 text-center" aria-label="Placar">
              {stat("Em jogo", view.currentValue > 0 ? view.currentValue : "—", true)}
              {stat("Pilha", view.myPileCount)}
              {stat("Pontos", view.myPoints)}
            </section>

            <div
              className={cn(
                "rounded-2xl px-3 py-2 text-center text-2xl font-black uppercase tracking-wide landscape:text-xl",
                view.myTurn ? "bg-amber-300 text-ink" : "bg-ink-3/90 text-white",
              )}
              role="status"
            >
              {view.spectator
                ? "Assistindo"
                : view.myTurn
                  ? refill
                    ? "Fim da jogada"
                    : "SUA VEZ"
                  : `Vez de ${nameOf(view.turnId)}`}
            </div>

            {view.hasForgotten && (
              <div className="flex items-center gap-2 rounded-xl bg-rose-700 p-2">
                <img src={FORGOTTEN_CARD_URL} alt="" className="h-14 shrink-0 -rotate-6" />
                <p className="text-sm font-black leading-tight">
                  Você está com o Ops! Esqueci! Fique com ela até o fim da rodada e perde 1 ponto.
                </p>
              </div>
            )}

            {view.autopilotNotice && (
              <p className="rounded-xl bg-sky-700 px-3 py-2 text-center text-sm font-black" role="status">
                <Icon name="robot" /> O piloto automático jogou por você enquanto você estava fora.
              </p>
            )}

            {view.absent ? (
              <AbsentBanner absent={view.absent} small />
            ) : (
              view.waitingForId && (
                <p className="rounded-2xl bg-ink-3/90 p-3 text-center text-lg font-black">
                  <Icon name="hourglass" /> Aguardando {nameOf(view.waitingForId)}
                </p>
              )
            )}
            {view.removableIds.map((removeId) => (
              <BigButton
                key={removeId}
                variant="danger"
                onClick={() => sendInput({ type: "remove_player", playerId: removeId })}
              >
                Remover {nameOf(removeId)}
              </BigButton>
            ))}
          </aside>

          {!view.spectator && (
            <section
              // Bottom padding: room for the buttons' 6px "pressable" shadow (the root clips).
              className="flex min-h-0 min-w-0 flex-1 flex-col justify-end gap-2 px-1 pb-2"
              aria-label="Jogada"
            >
              <Hand
                hand={view.hand}
                options={view.playOptions}
                selected={selected}
                active={canPlay}
                onToggle={toggle}
              />
              <div className="flex items-stretch gap-2">
                {canPlay && (
                  <BigButton className={COMPACT} disabled={!option} onClick={play}>
                    Jogar
                  </BigButton>
                )}
                {canPlay && view.canTakePile && (
                  <BigButton
                    variant="secondary"
                    className={COMPACT}
                    onClick={() => sendInput({ type: "take_pile" })}
                  >
                    Pegar pilha
                  </BigButton>
                )}
                {refill && (
                  <>
                    {/* Small square on purpose (remembering to draw is part of the game), with a
                        warning sign so it is still findable. */}
                    <button
                      type="button"
                      disabled={!view.canDraw}
                      onClick={() => sendInput({ type: "draw" })}
                      aria-label="Comprar cartas"
                      className={cn(
                        ROW_H,
                        "flex aspect-square shrink-0 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-2xl bg-orange-500 text-white shadow-[0_6px_0_0_#9a3412] transition-transform active:translate-y-1.5 active:shadow-none disabled:opacity-40",
                        "focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
                      )}
                    >
                      <Icon name="warning" className="text-2xl landscape:text-xl" />
                      <span className="text-[0.6rem] font-black uppercase leading-none">Comprar</span>
                    </button>
                    <BigButton className={COMPACT} disabled={!view.canEndTurn} onClick={endTurn}>
                      Finalizar turno
                    </BigButton>
                  </>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {rulesOpen && <RulesSheet onClose={() => setRulesOpen(false)} />}
      {picker && (
        <ValuePicker
          values={picker}
          onClose={() => setPicker(null)}
          onPick={(wildValue) => {
            if (option) sendInput({ type: "play", cardIds: option.cardIds, wildValue });
            setPicker(null);
          }}
        />
      )}
      <Toast
        toastKey={toast?.key ?? 0}
        message={toast && toast.key !== dismissedKey ? toast.message : null}
        onDismiss={dismissToast}
      />
    </div>
  );
}
