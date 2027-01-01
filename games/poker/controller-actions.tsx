import { Icon, cn } from "@party-games/ui";
import { useState, type ReactNode } from "react";
import { ART, frame } from "./art";
import {
  PRE_LABELS,
  amountAt,
  buttonsFor,
  clampAmount,
  positionOf,
  presets,
  raiseAction,
  raiseLabel,
  sliderSteps,
  stepDown,
  stepUp,
  type Raise,
} from "./controller-logic";
import { chips } from "./format";
import { Picture } from "./look";
import type { Action, ActionOptions, Input, PlayerView } from "./types";

type Me = NonNullable<PlayerView["me"]>;

const BUTTON = "min-w-0 touch-manipulation select-none px-1 leading-tight active:brightness-125 disabled:opacity-50";

/* Thumb-sized range input, flat colors. */
const SLIDER_CSS = `
.pk-range { -webkit-appearance: none; appearance: none; background: transparent; height: 2.5rem; }
@media (max-height: 640px) { .pk-range { height: 2.25rem; } }
.pk-range::-webkit-slider-runnable-track { height: .625rem; border-radius: 99px; background: #4a3575; }
.pk-range::-webkit-slider-thumb { -webkit-appearance: none; width: 2.25rem; height: 2.25rem; margin-top: -.8125rem; border-radius: 99px; background: #ffd60a; border: 4px solid #fff; }
.pk-range::-moz-range-track { height: .625rem; border-radius: 99px; background: #4a3575; }
.pk-range::-moz-range-thumb { width: 1.75rem; height: 1.75rem; border-radius: 99px; background: #ffd60a; border: 4px solid #fff; }
`;

function Amount({ raise, step, value, onChange }: { raise: Raise; step: number; value: number; onChange: (value: number) => void }) {
  const arrow = cn(BUTTON, "h-10 w-11 shrink-0 text-3xl [@media(max-height:640px)]:h-9");
  return (
    <>
      <style>{SLIDER_CSS}</style>
      <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Atalhos de valor">
        {presets(raise).map((p) => (
          <button
            key={p.key}
            type="button"
            aria-pressed={value === p.value}
            onClick={() => onChange(p.value)}
            className={cn(BUTTON, "h-9 whitespace-nowrap text-lg [@media(max-height:640px)]:h-8", value === p.value && "text-ink")}
            style={frame(value === p.value ? "turn" : "dark", "10px")}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Diminuir" disabled={value <= raise.min} onClick={() => onChange(stepDown(value, raise, step))} className={arrow} style={frame("dark", "10px")}>
          −
        </button>
        <input
          type="range"
          aria-label="Valor"
          aria-valuetext={chips(value)}
          min={0}
          max={sliderSteps(raise, step)}
          step={1}
          value={positionOf(value, raise, step)}
          onChange={(e) => onChange(amountAt(Number(e.target.value), raise, step))}
          className="pk-range min-w-0 flex-1 touch-pan-y"
        />
        <button type="button" aria-label="Aumentar" disabled={value >= raise.max} onClick={() => onChange(stepUp(value, raise, step))} className={arrow} style={frame("dark", "10px")}>
          +
        </button>
      </div>
    </>
  );
}

/**
 * My turn. Every button has a fixed slot: what is not allowed leaves a hole, so nothing moves
 * under the thumb. "Desistir" and "Passar/Pagar" are always in the same two places.
 */
function TurnButtons({
  options,
  step,
  turnSeq,
  disabled,
  onAct,
}: {
  options: ActionOptions;
  step: number;
  turnSeq: number;
  disabled: boolean;
  onAct: (action: Action) => void;
}) {
  // Tied to the turn: a snapshot keeps the chosen value, a new turn starts at the minimum.
  const [chosen, setChosen] = useState<{ seq: number; value: number } | null>(null);
  const { middle, allIn, raise } = buttonsFor(options);
  const value = raise ? clampAmount(chosen?.seq === turnSeq ? chosen.value : raise.min, raise) : 0;
  const noRaise = options.raise ? "Para aumentar, só com all-in" : "Não dá para aumentar agora";

  return (
    <>
      {raise ? (
        <>
          <Amount raise={raise} step={step} value={value} onChange={(v) => setChosen({ seq: turnSeq, value: v })} />
          <button
            type="button"
            disabled={disabled}
            onClick={() => onAct(raiseAction(value, raise))}
            className={cn(BUTTON, "h-12 shrink-0 text-2xl [@media(max-height:640px)]:h-11")}
            style={frame("green")}
          >
            {raiseLabel(value, raise)}
          </button>
        </>
      ) : (
        <p className="grid min-h-0 flex-1 place-items-center px-3 text-center text-xl" style={frame("off")}>{noRaise}</p>
      )}
      <div className="grid shrink-0 grid-cols-[1fr_1.35fr_0.8fr] gap-2">
        <button type="button" disabled={disabled} onClick={() => onAct({ type: "fold" })} className={cn(BUTTON, "h-12 text-xl [@media(max-height:640px)]:h-11")} style={frame("red")}>
          Desistir
        </button>
        <button type="button" disabled={disabled} onClick={() => onAct(middle.action)} className={cn(BUTTON, "h-12 text-xl [@media(max-height:640px)]:h-11")} style={frame("blue")}>
          {middle.label}
        </button>
        {allIn && (
          <button type="button" disabled={disabled} onClick={() => onAct({ type: "all_in" })} className={cn(BUTTON, "h-12 text-xl text-ink [@media(max-height:640px)]:h-11")} style={frame("gold")}>
            All-in
          </button>
        )}
      </div>
    </>
  );
}

function PreActions({ me, disabled, send }: { me: Me; disabled: boolean; send: (input: Input) => void }) {
  return (
    <>
      <p className="shrink-0 text-center text-lg leading-tight text-white/90">Antes da sua vez:</p>
      <div className="flex shrink-0 flex-col gap-1.5">
        {PRE_LABELS.map(({ pre, label }) => {
          const on = me.pre === pre;
          return (
            <button
              key={pre}
              type="button"
              role="checkbox"
              aria-checked={on}
              disabled={disabled}
              onClick={() => send({ type: "pre", pre: on ? null : pre })}
              className={cn(BUTTON, "flex h-11 items-center gap-3 px-3 text-xl [@media(max-height:640px)]:h-10", on && "text-ink")}
              style={frame(on ? "turn" : "dark")}
            >
              <span aria-hidden className={cn("grid size-6 place-items-center rounded-md border-2", on ? "border-ink bg-ink text-pop-yellow" : "border-white")}>
                {on && <Icon name="check" />}
              </span>
              {label}
            </button>
          );
        })}
      </div>
    </>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="px-4 py-2 text-center text-xl leading-tight" style={frame("plate")}>{children}</p>;
}

function Big({ onClick, disabled, children }: { onClick: () => void; disabled: boolean; children: ReactNode }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className={cn(BUTTON, "min-h-16 px-2 text-3xl [@media(max-height:640px)]:min-h-14 [@media(max-height:640px)]:text-2xl")} style={frame("green", "16px")}>
      {children}
    </button>
  );
}

/** The bottom block of the play screen: always the same height, so nothing above it jumps. */
export function Actions({
  view,
  me,
  step,
  locked,
  onAct,
  send,
}: {
  view: PlayerView;
  me: Me;
  /** Big blind. */
  step: number;
  /** Something was just sent. */
  locked: boolean;
  onAct: (action: Action) => void;
  send: (input: Input) => void;
}) {
  const cash = view.config.mode === "cash";
  const rebuy = me.canRebuy && (
    <Big disabled={locked} onClick={() => send({ type: "rebuy" })}>
      Recomprar
    </Big>
  );
  let content: ReactNode;
  if (me.away) {
    content = (
      <>
        <Note>Você está ausente: a mesa passa ou desiste por você.</Note>
        <Big disabled={locked} onClick={() => send({ type: "sit_in" })}>
          Voltei!
        </Big>
      </>
    );
  } else if (me.options) {
    content = <TurnButtons options={me.options} step={step} turnSeq={view.turnSeq} disabled={locked} onAct={onAct} />;
  } else if (view.phase === "result") {
    const won = view.result?.awards.flatMap((a) => a.winners).filter((w) => w.playerId === view.seats.find((s) => s.seat === me.seat)?.playerId) ?? [];
    const total = won.reduce((sum, w) => sum + w.amount, 0);
    content = (
      <>
        {total > 0 && <p className="flex items-center justify-center gap-2 px-3 py-2 text-2xl text-ink" style={frame("turn")}>
            <Picture src={ART.trophy} className="-my-1 h-8" /> Você ganhou {chips(total)}!</p>}
        {(me.canShow || me.canRebuy) && (
          // Side by side: everything has to fit in the fixed block.
          <div className="grid auto-cols-fr grid-flow-col gap-2">
            {me.canShow && (
              <Big disabled={locked} onClick={() => send({ type: "show" })}>
                <Icon name="eye" /> Mostrar cartas
              </Big>
            )}
            {rebuy}
          </div>
        )}
        {me.canShow && <p className="text-center text-lg leading-tight text-white/90">Ninguém vê se você não mostrar.</p>}
        {total === 0 && !me.canShow && !me.canRebuy && <Note>Fim da mão. A próxima já vem.</Note>}
      </>
    );
  } else if (me.status === "busted") {
    content = (
      <>
        <Note>
          {me.rebuyPending ? "Recompra feita: as fichas chegam na próxima mão." : cash ? "Suas fichas acabaram." : "Suas fichas acabaram nesta mão."}
        </Note>
        {rebuy}
      </>
    );
  } else if (me.status === "sitting_out") {
    content = (
      <>
        <Note>Você está fora das próximas mãos.</Note>
        <div className="grid auto-cols-fr grid-flow-col gap-2">
          <Big disabled={locked} onClick={() => send({ type: "sit_in" })}>
            Voltar a jogar
          </Big>
          {rebuy}
        </div>
      </>
    );
  } else if (me.canPre) {
    content = <PreActions me={me} disabled={locked} send={send} />;
  } else {
    const text =
      view.phase === "waiting"
        ? "Esperando mais um jogador para dar as cartas."
        : me.status === "waiting"
          ? "Você entra na próxima mão."
          : me.status === "folded"
            ? "Você desistiu desta mão."
            : me.status === "all_in"
              ? "Você está all-in. Boa sorte!"
              : "Aguarde a sua vez.";
    content = (
      <>
        <Note>{text}</Note>
        {me.rebuyPending && <Note>Recompra pedida: vem na próxima mão.</Note>}
        {me.sitOutNext && <Note>Você sai a partir da próxima mão.</Note>}
        {view.phase === "waiting" && rebuy}
      </>
    );
  }
  return (
    <section aria-label="Jogada" className="flex h-[12rem] shrink-0 flex-col justify-end gap-1.5 [@media(max-height:640px)]:h-[10.75rem] [@media(max-height:640px)]:gap-1">
      {content}
    </section>
  );
}
