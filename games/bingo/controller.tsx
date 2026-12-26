"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { BigButton, Icon, cn } from "@party-games/ui";
import { useEffect, useRef, useState } from "react";
import { CardCountPicker, CardsArea } from "./controller-cards";
import { usePrefs } from "./controller-prefs";
import { CardSettings } from "./controller-settings";
import { BALL_SPIN_MS, MAX_NUMBER } from "./constants";
import { ConfirmDialog } from "./dialog";
import { Ball, BingoStyles } from "./look";
import { ballLabel } from "./numbers";
import { CheckCardModal, IntervalStepper, SetupOptions } from "./panels";
import { missingText, placeLabel, sortedWinners, stageLabel, WIN_MODE_LABEL } from "./texts";
import type { ControlsView, Input, PlayerView } from "./types";

type Send = (input: Input) => void;

/**
 * Esconde a bolinha nova enquanto a TV gira o globo (`BALL_SPIN_MS`), para o celular não
 * entregar o número antes da hora. Devolve quantas bolinhas mostrar.
 */
function useVisibleCount(count: number): number {
  // Guarda quantas já foram reveladas: a bolinha nova fica escondida desde o primeiro render
  // (antes ela aparecia por um quadro, até o efeito rodar).
  const [shown, setShown] = useState(count);
  useEffect(() => {
    setShown((prev) => Math.min(prev, count)); // desfeita ou nova partida: na hora
    const timer = window.setTimeout(() => setShown(count), BALL_SPIN_MS);
    return () => window.clearTimeout(timer);
  }, [count]);
  return Math.min(count, shown);
}

/** Contagem regressiva local (a espera depois do bingo falso). */
function useCountdown(ms: number): number {
  const [left, setLeft] = useState(ms);
  useEffect(() => {
    setLeft(ms);
    if (ms <= 0) return;
    const end = performance.now() + ms;
    const timer = window.setInterval(() => {
      const rest = Math.max(0, end - performance.now());
      setLeft(rest);
      if (rest <= 0) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [ms]);
  return left;
}

function Message({ icon, title, children }: { icon: "eye" | "hourglass" | "trophy" | "party"; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-4 text-center">
      <div className="text-6xl text-white">
        <Icon name={icon} />
      </div>
      <div className="text-balance text-2xl font-black text-white">{title}</div>
      {children && <div className="text-lg text-white/85">{children}</div>}
    </div>
  );
}

/** Controles do globo no celular do VIP (os mesmos da TV). */
function VipControls({ controls, view, send }: { controls: ControlsView; view: PlayerView; send: Send }) {
  const [dialog, setDialog] = useState<"check" | "undo" | "reset" | "finish" | null>(null);
  const close = () => setDialog(null);
  const last = view.drawn[view.drawn.length - 1];
  const small = "min-h-0 py-3 text-base";
  return (
    <details className="rounded-2xl bg-ink-2/85 p-3 ring-1 ring-white/20" open={controls.canResume}>
      <summary className="cursor-pointer select-none text-lg font-black text-white">
        Controles do globo (VIP)
      </summary>
      <div className="mt-3 flex flex-col gap-2">
        {!controls.canResume && view.checks.length > 0 && (
          <BigButton variant="secondary" className={small} onClick={() => send({ type: "dismiss_checks" })}>
            Fechar aviso da TV
          </BigButton>
        )}
        {controls.canResume ? (
          <div className="grid grid-cols-2 gap-2">
            {controls.canAdvance && (
              <BigButton className={cn(small, "col-span-2")} onClick={() => send({ type: "resume", advance: true })}>
                Próximo prêmio
              </BigButton>
            )}
            <BigButton
              variant={controls.canAdvance ? "secondary" : "primary"}
              className={small}
              onClick={() => send({ type: "resume" })}
            >
              {controls.canAdvance ? "Mesmo prêmio" : "Continuar sorteio"}
            </BigButton>
            <BigButton variant="secondary" className={small} onClick={() => send({ type: "finish" })}>
              Encerrar
            </BigButton>
          </div>
        ) : (
          <BigButton disabled={!controls.canDraw} onClick={() => send({ type: "draw" })}>
            {view.drawn.length >= MAX_NUMBER ? "Todas as bolinhas saíram" : "Sortear bolinha"}
          </BigButton>
        )}
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-ink/60 p-2">
          <BigButton
            block={false}
            variant={controls.auto ? "danger" : "secondary"}
            className="min-h-0 px-4 py-2 text-base"
            disabled={!controls.auto && !controls.canAuto}
            onClick={() => send({ type: "auto", on: !controls.auto })}
          >
            {controls.auto ? "Pausar auto" : "Automático"}
          </BigButton>
          <IntervalStepper
            seconds={view.settings.autoIntervalS}
            onChange={(autoIntervalS) => send({ type: "configure", autoIntervalS })}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <BigButton variant="secondary" className={small} disabled={!controls.canCheck} onClick={() => setDialog("check")}>
            Conferir cartela
          </BigButton>
          <BigButton variant="secondary" className={small} disabled={!controls.canUndo} onClick={() => setDialog("undo")}>
            Desfazer
          </BigButton>
          <BigButton variant="secondary" className={small} disabled={!controls.canReset} onClick={() => setDialog("reset")}>
            Nova partida
          </BigButton>
          <BigButton variant="secondary" className={small} disabled={!controls.canFinish} onClick={() => setDialog("finish")}>
            Encerrar
          </BigButton>
        </div>
      </div>
      {dialog === "check" && (
        <CheckCardModal onCheck={(cardId) => send({ type: "check_card", cardId })} onClose={close} />
      )}
      {dialog === "undo" && last !== undefined && (
        <ConfirmDialog
          title="Desfazer última bolinha?"
          message={`A bolinha ${ballLabel(last)} volta para o globo.`}
          confirmLabel="Desfazer"
          onConfirm={() => send({ type: "undo" })}
          onCancel={close}
        />
      )}
      {dialog === "reset" && (
        <ConfirmDialog
          title="Começar nova partida?"
          message="Todas as bolinhas voltam para o globo e os vencedores são apagados. As cartelas continuam as mesmas."
          confirmLabel="Nova partida"
          onConfirm={() => send({ type: "reset" })}
          onCancel={close}
        />
      )}
      {dialog === "finish" && (
        <ConfirmDialog
          title="Encerrar o bingo?"
          message="A partida acaba e vai para o placar da sala."
          confirmLabel="Encerrar"
          onConfirm={() => send({ type: "finish" })}
          onCancel={close}
        />
      )}
    </details>
  );
}

/** Resultado da última conferência desta cartela (bingo ou "ainda não"). */
function MyStatus({ view, me }: { view: PlayerView; me: string }) {
  const mine = [...view.checks].reverse().find((c) => c.playerId === me);
  const myWin = view.winners.find((w) => w.playerId === me && w.stage === view.stage);
  if (myWin) {
    return (
      <div className="bingo-pop rounded-2xl bg-emerald-500 p-3 text-center text-2xl font-black text-white">
        <Icon name="trophy" /> BINGO! {placeLabel(myWin.place)}
      </div>
    );
  }
  if (mine?.result === "not_yet") {
    return (
      <div className="bingo-pop rounded-2xl bg-rose-500 p-3 text-center text-xl font-black text-white">
        Ainda não! {missingText(mine.missing)}.
      </div>
    );
  }
  if (view.missing === 1) {
    return (
      <div className="rounded-2xl bg-amber-300 p-2 text-center text-xl font-black text-ink">
        Por uma!
      </div>
    );
  }
  return null;
}

/** Prêmio que está valendo, com aviso quando ele muda. */
function PrizeBar({ view }: { view: PlayerView }) {
  const stage = view.settings.stages[view.stage];
  const [notice, setNotice] = useState<string | null>(null);
  const previous = useRef(view.stage);
  useEffect(() => {
    if (view.stage === previous.current) return;
    previous.current = view.stage;
    const next = view.settings.stages[view.stage];
    if (!next) return;
    setNotice(`Agora vale: ${WIN_MODE_LABEL[next.mode]}!`);
    navigator.vibrate?.([120, 80, 120]);
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [view.stage, view.settings.stages]);
  if (!stage) return null;
  return (
    <div className="flex flex-col gap-1">
      {notice && (
        <div className="bingo-pop rounded-2xl bg-amber-300 p-2 text-center text-xl font-black text-ink">{notice}</div>
      )}
      <div className="rounded-2xl bg-ink-2/85 p-2 text-center ring-1 ring-white/20">
        <div className="text-base font-black text-white">
          {stageLabel(view.stage)} · {WIN_MODE_LABEL[stage.mode]}
        </div>
        {stage.prize && <div className="text-sm font-bold text-amber-300">{stage.prize}</div>}
      </div>
    </div>
  );
}

/**
 * Enquanto a bolinha nova está escondida (a TV ainda gira), mostra as cartelas e o "por uma!"
 * da view anterior: senão "Falta N" mudaria antes do número aparecer.
 */
function useShownCards(view: PlayerView, visibleCount: number): Pick<PlayerView, "cards" | "missing"> {
  const stale = useRef<Pick<PlayerView, "cards" | "missing"> | null>(null);
  const revealed = visibleCount >= view.drawn.length;
  if (revealed) stale.current = { cards: view.cards, missing: view.missing };
  if (revealed || !stale.current) return view;
  // As marcações seguem ao vivo (tocar num número antigo durante o giro não pode sumir).
  const live = new Map(view.cards.map((c) => [c.id, c.marks]));
  return {
    missing: stale.current.missing,
    cards: stale.current.cards.map((c) => ({ ...c, marks: live.get(c.id) ?? c.marks })),
  };
}

function Playing({ view: liveView, me, send }: { view: PlayerView; me: string; send: Send }) {
  const [prefs, setPrefs] = usePrefs();
  const visibleCount = useVisibleCount(liveView.drawn.length);
  const view: PlayerView = { ...liveView, ...useShownCards(liveView, visibleCount) };
  const visible = view.drawn.slice(0, visibleCount);
  const visibleSet = new Set(visible);
  const last = visible[visible.length - 1] ?? null;
  const cooldown = useCountdown(view.claimCooldownMs);

  // Vibra (Android) quando sai um número de alguma cartela; padrão diferente se ficou "por uma".
  const lastSeen = useRef(last);
  useEffect(() => {
    if (last !== null && last !== lastSeen.current && view.cards.some((c) => c.cells.includes(last))) {
      navigator.vibrate?.(view.missing === 1 ? [80, 60, 80, 60, 200] : 80);
    }
    lastSeen.current = last;
  }, [last, view.cards, view.missing]);

  return (
    <>
      <PrizeBar view={view} />
      <div className="flex items-center gap-3 rounded-2xl bg-ink-2/85 p-3">
        {last !== null ? (
          <Ball key={visible.length} n={last} size="4.5rem" className="bingo-drop" />
        ) : (
          <Ball n={null} size="4.5rem" className="opacity-50" />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-3xl font-black text-white">{last !== null ? ballLabel(last) : "Aguarde…"}</span>
          <span className="text-sm font-bold text-white/80">
            {visible.length} de {MAX_NUMBER}
          </span>
        </div>
        <div className="flex -space-x-2">
          {visible
            .slice(-4, -1)
            .reverse()
            .map((n, i) => (
              <Ball key={`${i}-${n}`} n={n} size="2.25rem" />
            ))}
        </div>
      </div>

      <MyStatus view={view} me={me} />

      <CardsArea
        view={view}
        me={me}
        prefs={prefs}
        visible={visibleSet}
        interactive
        onMark={(cardId, n, on) => send({ type: "mark", cardId, n, on })}
      />
      <div className="px-1 text-center text-sm text-white/80">
        {prefs.autoMark ? "O celular marca os números sozinho" : "Toque nos números que saíram para marcar"}
      </div>

      <BigButton
        className={cn("min-h-20 text-4xl", view.canClaim && "bg-amber-400 text-ink shadow-[0_6px_0_0_#b45309]")}
        disabled={!view.canClaim}
        onClick={() => send({ type: "claim" })}
      >
        {cooldown > 0
          ? `Espere ${Math.ceil(cooldown / 1000)} s`
          : !view.canClaim && view.hasWon
            ? "Você já fez bingo!"
            : "BINGO!"}
      </BigButton>
      <CardSettings prefs={prefs} onChange={setPrefs} />
    </>
  );
}

function Setup({ view, send }: { view: PlayerView; send: Send }) {
  const [prefs, setPrefs] = usePrefs();
  const controls = view.controls;
  return (
    <>
      {controls ? (
        <div className="flex flex-col gap-3 rounded-2xl bg-ink-2/85 p-3">
          <SetupOptions settings={view.settings} onConfigure={(patch) => send({ type: "configure", ...patch })} />
          <BigButton disabled={!controls.canBegin} onClick={() => send({ type: "begin" })}>
            Começar o sorteio
          </BigButton>
        </div>
      ) : (
        <Message icon="hourglass" title="Quase lá!">
          <ul className="flex flex-col gap-0.5">
            {view.settings.stages.map((s, i) => (
              <li key={i}>
                {stageLabel(i)} · {WIN_MODE_LABEL[s.mode]}
                {s.prize ? ` (${s.prize})` : ""}
              </li>
            ))}
          </ul>
          Esperando o sorteio começar.
        </Message>
      )}
      {view.canSetCards && (
        <CardCountPicker count={view.cards.length} onPick={(count) => send({ type: "set_cards", count })} />
      )}
      <CardsArea view={view} me="" prefs={prefs} visible={new Set()} interactive={false} onMark={() => undefined} />
      <CardSettings prefs={prefs} onChange={setPrefs} />
    </>
  );
}

export default function BingoController({ view, me, sendInput }: ControllerViewProps<PlayerView, Input>) {
  if (!view.isParticipant) {
    return (
      <div className="flex min-h-0 w-full flex-1 flex-col justify-center">
        <Message icon="eye" title="Você está assistindo">
          Você ganha uma cartela no próximo bingo. Se tiver uma de papel, jogue com ela!
        </Message>
      </div>
    );
  }

  const controls = view.controls;
  return (
    <div className="flex min-h-0 w-full flex-1 touch-manipulation flex-col gap-3 overflow-y-auto pb-2">
      <BingoStyles />

      {view.phase === "setup" && <Setup view={view} send={sendInput} />}

      {view.phase === "playing" && (
        <>
          <Playing view={view} me={me.id} send={sendInput} />
          {controls && <VipControls controls={controls} view={view} send={sendInput} />}
        </>
      )}

      {view.phase === "final" && <FinalResult view={view} me={me.id} />}
    </div>
  );
}

function FinalResult({ view, me }: { view: PlayerView; me: string }) {
  const mine = sortedWinners(view.winners.filter((w) => w.playerId === me));
  const total = view.winners.length;
  return (
    <div className="flex flex-1 flex-col justify-center gap-3">
      <Message icon={mine.length > 0 ? "trophy" : "party"} title={mine.length > 0 ? "Você ganhou!" : "Fim do bingo"}>
        {total === 0
          ? "Ninguém fez bingo desta vez."
          : mine.length === 0
            ? `${total} ${total === 1 ? "cartela ganhou" : "cartelas ganharam"}.`
            : null}
      </Message>
      {mine.length > 0 && (
        <ul className="flex flex-col gap-2">
          {mine.map((w, i) => {
            const stage = view.settings.stages[w.stage];
            return (
              <li key={i} className="rounded-2xl bg-ink-2/85 p-3 text-center ring-1 ring-white/20">
                <div className="text-xl font-black text-white">
                  {stageLabel(w.stage)}: {placeLabel(w.place)}
                </div>
                {stage && (
                  <div className="text-base font-bold text-amber-300">
                    {WIN_MODE_LABEL[stage.mode]}
                    {stage.prize ? ` · ${stage.prize}` : ""}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
