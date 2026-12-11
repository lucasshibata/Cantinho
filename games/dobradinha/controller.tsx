"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { BigButton, Icon, Toast, cn } from "@party-games/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { Hand, matchingOption } from "./controller-hand";
import { RulesSheet, Sheet } from "./rules-sheet";
import type { Input, PlayerView } from "./types";
import { isGameEvent } from "./types";
import { ValuePicker } from "./value-picker";

type Props = ControllerViewProps<PlayerView, Input>;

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
  const [confirmEnd, setConfirmEnd] = useState(false);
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

  // Forgotten card for me.
  const eventKey = lastEvent?.key ?? null;
  const event = lastEvent?.event;
  useEffect(() => {
    if (
      eventKey !== null &&
      isGameEvent(event) &&
      event.type === "forgot" &&
      event.playerId === me.id
    ) {
      vibrate([300]);
    }
  }, [eventKey, event, me.id]);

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

  const endTurn = () => {
    if (view.endTurnForgets) setConfirmEnd(true);
    else sendInput({ type: "end_turn" });
  };

  const inGame = view.phase === "playing";
  const highlight = view.myTurn && inGame;

  const topBar = (
    <header className="flex items-center justify-between gap-2">
      <div className="text-sm font-black uppercase tracking-wider text-white/85">
        {view.round > 0 ? `Rodada ${view.round}/${view.totalRounds}` : "Dobradinha"}
      </div>
      <button
        type="button"
        onClick={() => setRulesOpen(true)}
        className="inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-full bg-ink-2/85 px-4 text-base font-black ring-2 ring-white/30"
      >
        <Icon name="question" /> Como jogar
      </button>
    </header>
  );

  return (
    <div
      className={cn(
        // The room shell gives a fixed-height box: scroll inside it instead of cutting content.
        "flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto rounded-2xl p-1 text-white transition-colors touch-manipulation",
        highlight && "bg-emerald-900",
      )}
    >
      {!inGame && topBar}

      {view.spectator && (
        <p className="rounded-2xl bg-ink-2/85 p-4 text-center text-xl font-black">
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
          <aside className="flex flex-col gap-2 landscape:w-60 landscape:shrink-0">
            {topBar}
            <section className="grid grid-cols-3 gap-2 text-center" aria-label="Placar">
              <div className="rounded-2xl bg-ink-2/85 p-2">
                <div className="text-xs font-bold uppercase text-white/85">Em jogo</div>
                <div className="text-4xl font-black landscape:text-3xl tabular-nums text-amber-300">
                  {view.currentValue > 0 ? view.currentValue : "—"}
                </div>
              </div>
              <div className="rounded-2xl bg-ink-2/85 p-2">
                <div className="text-xs font-bold uppercase text-white/85">Pilha</div>
                <div className="text-4xl font-black landscape:text-3xl tabular-nums">
                  {view.myPileCount}
                </div>
              </div>
              <div className="rounded-2xl bg-ink-2/85 p-2">
                <div className="text-xs font-bold uppercase text-white/85">Pontos</div>
                <div className="text-4xl font-black landscape:text-3xl tabular-nums">
                  {view.myPoints}
                </div>
              </div>
            </section>

            {view.hasForgotten && (
              <p className="rounded-xl bg-rose-600 px-3 py-2 text-center text-base font-black">
                <Icon name="alert" /> Você está com o Ops! Esqueci! (-1 ponto)
              </p>
            )}

            <div
              className={cn(
                "rounded-2xl px-4 py-3 text-center text-3xl font-black uppercase tracking-wide landscape:py-2 landscape:text-2xl",
                view.myTurn ? "bg-amber-300 text-ink" : "bg-ink-2/85 text-white",
              )}
              role="status"
            >
              {view.spectator
                ? "Assistindo"
                : view.myTurn
                  ? view.turnStep === "refill"
                    ? "Compre e finalize"
                    : "SUA VEZ"
                  : `Vez de ${nameOf(view.turnId)}`}
            </div>

            {view.waitingForId && (
              <div className="flex flex-col gap-2 rounded-2xl bg-ink-2/85 p-3 text-center">
                <p className="text-lg font-black">
                  <Icon name="hourglass" /> Aguardando {nameOf(view.waitingForId)}
                </p>
                {view.canRemoveWaiting && (
                  <BigButton
                    variant="danger"
                    onClick={() =>
                      sendInput({ type: "remove_player", playerId: view.waitingForId ?? "" })
                    }
                  >
                    Remover {nameOf(view.waitingForId)}
                  </BigButton>
                )}
              </div>
            )}
          </aside>

          {!view.spectator && (
            <section className="flex min-h-0 flex-1 flex-col justify-end gap-2" aria-label="Jogada">
              <Hand
                hand={view.hand}
                options={view.playOptions}
                selected={selected}
                active={canPlay}
                onToggle={toggle}
              />
              <div className="grid grid-cols-2 gap-2">
                {canPlay && (
                  <BigButton
                    className={cn("col-span-2", view.canTakePile && "landscape:col-span-1")}
                    disabled={!option}
                    onClick={play}
                  >
                    Jogar
                  </BigButton>
                )}
                {canPlay && view.canTakePile && (
                  <BigButton
                    variant="secondary"
                    className="col-span-2 landscape:col-span-1"
                    onClick={() => sendInput({ type: "take_pile" })}
                  >
                    Pegar pilha
                  </BigButton>
                )}
                {view.myTurn && view.turnStep === "refill" && (
                  <>
                    <BigButton
                      variant="secondary"
                      disabled={!view.canDraw}
                      onClick={() => sendInput({ type: "draw" })}
                    >
                      Comprar cartas
                    </BigButton>
                    <BigButton disabled={!view.canEndTurn} onClick={endTurn}>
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
      {confirmEnd && (
        <Sheet title="Finalizar sem comprar?" alert onClose={() => setConfirmEnd(false)}>
          <p className="text-lg font-bold">Você vai ficar com o Ops! Esqueci! (-1 ponto).</p>
          <BigButton
            variant="danger"
            onClick={() => {
              setConfirmEnd(false);
              sendInput({ type: "end_turn" });
            }}
          >
            Finalizar mesmo assim
          </BigButton>
          <BigButton variant="secondary" onClick={() => setConfirmEnd(false)}>
            Voltar
          </BigButton>
        </Sheet>
      )}
      <Toast
        toastKey={toast?.key ?? 0}
        message={toast && toast.key !== dismissedKey ? toast.message : null}
        onDismiss={dismissToast}
      />
    </div>
  );
}
