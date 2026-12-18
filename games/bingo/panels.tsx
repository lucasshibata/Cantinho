"use client";

import { BigButton, Icon, cn } from "@party-games/ui";
import { useState } from "react";
import { CARD_ID_LENGTH, isValidCardId, normalizeCardId } from "./cards";
import { AUTO_INTERVAL_MAX_S, AUTO_INTERVAL_MIN_S } from "./constants";
import { Modal } from "./dialog";
import { Ball } from "./look";
import { ballLabel } from "./numbers";
import { elapsedLabel, WIN_MODE_HINT, WIN_MODE_LABEL } from "./texts";
import { WIN_MODES, type DrawnBall, type Settings, type WinMode } from "./types";
import { RATE_MAX, RATE_MIN, type VoiceSettings, type VoiceStatus } from "./voice";

/* Peças de controle do globo, usadas pela TV e pelo celular do VIP. */

/** Escolha do modo de vitória (só antes de começar). */
export function WinModePicker({
  value,
  onPick,
  compact = false,
}: {
  value: WinMode;
  onPick: (mode: WinMode) => void;
  compact?: boolean;
}) {
  return (
    <div className={cn("grid gap-2", compact ? "grid-cols-2" : "grid-cols-5")}>
      {WIN_MODES.map((mode) => (
        <button
          key={mode}
          type="button"
          aria-pressed={value === mode}
          onClick={() => onPick(mode)}
          className={cn(
            "flex touch-manipulation flex-col items-center justify-center gap-1 rounded-2xl p-3 text-center ring-2 transition-transform active:scale-95",
            value === mode
              ? "bg-amber-300 text-ink ring-amber-200"
              : "bg-ink-2/85 text-white ring-white/25 hover:ring-white/60",
          )}
        >
          <span className="text-lg font-black leading-tight">{WIN_MODE_LABEL[mode]}</span>
          <span className={cn("text-sm", value === mode ? "text-ink/80" : "text-white/80")}>
            {WIN_MODE_HINT[mode]}
          </span>
        </button>
      ))}
    </div>
  );
}

/** Intervalo do automático, com - e +. */
export function IntervalStepper({
  seconds,
  onChange,
}: {
  seconds: number;
  onChange: (seconds: number) => void;
}) {
  const step = (delta: number) =>
    onChange(Math.min(AUTO_INTERVAL_MAX_S, Math.max(AUTO_INTERVAL_MIN_S, seconds + delta)));
  const button =
    "flex h-10 w-10 touch-manipulation items-center justify-center rounded-full bg-ink/70 text-xl font-black text-white ring-1 ring-white/30 disabled:opacity-40";
  return (
    <div className="flex items-center gap-2" role="group" aria-label="Intervalo do automático">
      <button
        type="button"
        className={button}
        onClick={() => step(-1)}
        disabled={seconds <= AUTO_INTERVAL_MIN_S}
        aria-label="Diminuir intervalo"
      >
        −
      </button>
      <span className="w-14 text-center text-lg font-black tabular-nums text-white">{seconds} s</span>
      <button
        type="button"
        className={button}
        onClick={() => step(1)}
        disabled={seconds >= AUTO_INTERVAL_MAX_S}
        aria-label="Aumentar intervalo"
      >
        +
      </button>
    </div>
  );
}

/** Conferir uma cartela de papel pelo ID impresso. */
export function CheckCardModal({
  onCheck,
  onClose,
}: {
  onCheck: (cardId: string) => void;
  onClose: () => void;
}) {
  const [raw, setRaw] = useState("");
  const [error, setError] = useState(false);
  const submit = () => {
    const id = normalizeCardId(raw);
    if (!isValidCardId(id)) {
      setError(true);
      return;
    }
    onCheck(id);
    onClose();
  };
  return (
    <Modal title="Conferir cartela" onClose={onClose}>
      <p className="text-white/85">
        Digite o código impresso no canto da cartela (ex.: <b>K7Q2X</b>). O sistema confere com
        as bolinhas que já saíram.
      </p>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <input
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value.toUpperCase());
            setError(false);
          }}
          maxLength={CARD_ID_LENGTH + 2}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          aria-label="Código da cartela"
          aria-invalid={error}
          className="rounded-2xl bg-ink px-4 py-3 text-center text-4xl font-black uppercase tracking-[0.3em] text-white ring-2 ring-white/30 focus:outline-none focus:ring-amber-300"
          placeholder="ABCDE"
        />
        {error && (
          <p className="text-center font-bold text-rose-300">
            Código inválido: são {CARD_ID_LENGTH} letras ou números.
          </p>
        )}
        <BigButton type="submit">Conferir</BigButton>
      </form>
    </Modal>
  );
}

/** Lista de todas as bolinhas, na ordem em que saíram, com o tempo de jogo. */
export function HistoryModal({ drawn, onClose }: { drawn: readonly DrawnBall[]; onClose: () => void }) {
  return (
    <Modal title={`Ordem do sorteio (${drawn.length})`} onClose={onClose} className="max-w-2xl">
      {drawn.length === 0 ? (
        <p className="text-white/85">Nenhuma bolinha saiu ainda.</p>
      ) : (
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {drawn.map((ball, i) => (
            <li
              key={`${i}-${ball.n}`}
              className="flex items-center gap-3 rounded-2xl bg-ink/60 px-3 py-2"
            >
              <span className="w-8 text-right text-sm font-bold text-white/70">{i + 1}º</span>
              <Ball n={ball.n} size="2.5rem" />
              <span className="flex-1 text-lg font-black text-white">{ballLabel(ball.n)}</span>
              <span className="text-sm tabular-nums text-white/70">{elapsedLabel(ball.atMs)}</span>
            </li>
          ))}
        </ol>
      )}
    </Modal>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-ink/60 px-4 py-3">
      <span className="font-bold text-white">{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-6 w-6 accent-amber-300"
      />
    </label>
  );
}

/** Ajustes da voz da TV. */
export function VoiceModal({
  settings,
  update,
  voices,
  status,
  onTest,
  onClose,
}: {
  settings: VoiceSettings;
  update: (patch: Partial<VoiceSettings>) => void;
  voices: readonly SpeechSynthesisVoice[];
  status: VoiceStatus;
  onTest: () => void;
  onClose: () => void;
}) {
  const usable = status === "ready";
  return (
    <Modal title="Voz do bingo" onClose={onClose}>
      {!usable && <VoiceNotice status={status} />}
      <Toggle label="Falar as bolinhas" checked={settings.enabled} onChange={(v) => update({ enabled: v })} />
      <Toggle
        label="Frases do bingo tradicional"
        checked={settings.traditional}
        onChange={(v) => update({ traditional: v })}
      />
      <Toggle
        label="Repetir em dígitos (cinco, dois)"
        checked={settings.repeatDigits}
        onChange={(v) => update({ repeatDigits: v })}
      />
      <label className="flex flex-col gap-1 rounded-2xl bg-ink/60 px-4 py-3">
        <span className="font-bold text-white">Volume: {Math.round(settings.volume * 100)}%</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={settings.volume}
          onChange={(e) => update({ volume: Number(e.target.value) })}
          className="accent-amber-300"
        />
      </label>
      <label className="flex flex-col gap-1 rounded-2xl bg-ink/60 px-4 py-3">
        <span className="font-bold text-white">Velocidade: {settings.rate.toFixed(2)}x</span>
        <input
          type="range"
          min={RATE_MIN}
          max={RATE_MAX}
          step={0.05}
          value={settings.rate}
          onChange={(e) => update({ rate: Number(e.target.value) })}
          className="accent-amber-300"
        />
      </label>
      {voices.length > 1 && (
        <label className="flex flex-col gap-1 rounded-2xl bg-ink/60 px-4 py-3">
          <span className="font-bold text-white">Voz</span>
          <select
            value={settings.voiceURI ?? ""}
            onChange={(e) => update({ voiceURI: e.target.value || null })}
            className="rounded-xl bg-ink px-3 py-2 text-white"
          >
            <option value="">Automática</option>
            {voices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
        </label>
      )}
      <BigButton variant="secondary" onClick={onTest} disabled={!usable}>
        <Icon name="sound" /> Testar voz
      </BigButton>
    </Modal>
  );
}

/** Aviso discreto quando o navegador não fala português. */
export function VoiceNotice({ status }: { status: VoiceStatus }) {
  if (status === "ready" || status === "loading") return null;
  return (
    <p className="rounded-2xl bg-ink/70 px-4 py-2 text-sm text-white/85">
      <Icon name="mute" />{" "}
      {status === "unsupported"
        ? "Este navegador não tem voz sintetizada: o bingo segue só com a tela."
        : "Não achamos voz em português neste navegador: o bingo segue só com a tela."}
    </p>
  );
}

/** Configurações exibidas na tela de início (modo e automático). */
export function SetupOptions({
  settings,
  onConfigure,
  compact = false,
}: {
  settings: Settings;
  onConfigure: (patch: { winMode?: WinMode; autoIntervalS?: number }) => void;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h3 className="text-lg font-black uppercase tracking-wide text-white/85">Como se ganha</h3>
        <WinModePicker
          value={settings.winMode}
          onPick={(winMode) => onConfigure({ winMode })}
          compact={compact}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-lg font-black uppercase tracking-wide text-white/85">
          Sorteio automático a cada
        </h3>
        <IntervalStepper
          seconds={settings.autoIntervalS}
          onChange={(autoIntervalS) => onConfigure({ autoIntervalS })}
        />
      </div>
    </div>
  );
}
