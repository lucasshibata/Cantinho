"use client";

import { BigButton, Icon, cn } from "@party-games/ui";
import { useEffect, useRef, useState } from "react";
import { CARD_ID_LENGTH, isValidCardId, normalizeCardId, winPatterns } from "./cards";
import {
  AUTO_INTERVAL_MAX_S,
  AUTO_INTERVAL_MIN_S,
  MAX_PAPER_CARDS,
  MAX_STAGES,
  PRIZE_MAX_LENGTH,
} from "./constants";
import { Modal } from "./dialog";
import { cleanPrize } from "./rules";
import { Ball } from "./look";
import { ballLabel } from "./numbers";
import { newCardIds } from "./print-sheet";
import { elapsedLabel, stageLabel, WIN_MODE_HINT, WIN_MODE_LABEL } from "./texts";
import {
  WIN_MODES,
  type ConfigurePatch,
  type ControlInput,
  type DrawnBall,
  type HostView,
  type Settings,
  type Stage,
  type WinMode,
} from "./types";
import { RATE_MAX, RATE_MIN, type VoiceSettings, type VoiceStatus } from "./voice";

/* Peças de controle do globo, usadas pela TV e pelo celular do VIP. */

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

/* ------------------------------------------------------------------ */
/* Prêmios em sequência                                                */
/* ------------------------------------------------------------------ */

/** Qual padrão desenhar quando o modo tem várias opções (linha, coluna...): só um exemplo. */
const EXAMPLE_INDEX: Partial<Record<WinMode, number>> = { line: 2, row: 2, column: 1, diagonal: 0 };

/** Mini-desenho 5x5 do padrão do modo (cores chapadas). */
export function MiniPattern({ mode, className }: { mode: WinMode; className?: string }) {
  const patterns = winPatterns(mode);
  const cells = new Set(patterns[EXAMPLE_INDEX[mode] ?? 0] ?? patterns[0] ?? []);
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0 grid-cols-5 gap-[2px] rounded-md bg-ink p-1", className)}
    >
      {Array.from({ length: 25 }, (_, i) => (
        <span
          key={i}
          className={cn("aspect-square rounded-[2px]", cells.has(i) ? "bg-amber-300" : "bg-white/20")}
        />
      ))}
    </span>
  );
}

const PRESETS: readonly { label: string; stages: Stage[] }[] = [
  { label: "Uma linha", stages: [{ mode: "line", prize: "" }] },
  {
    label: "Linha e cartela cheia",
    stages: [
      { mode: "line", prize: "" },
      { mode: "full", prize: "" },
    ],
  },
  {
    label: "Cantos, linha e cartela cheia",
    stages: [
      { mode: "corners", prize: "" },
      { mode: "line", prize: "" },
      { mode: "full", prize: "" },
    ],
  },
];

const PRIZE_SEND_DELAY_MS = 400;

function ModeGrid({ value, onPick }: { value: WinMode; onPick: (mode: WinMode) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
      {WIN_MODES.map((mode) => (
        <button
          key={mode}
          type="button"
          aria-pressed={value === mode}
          onClick={() => onPick(mode)}
          className={cn(
            "flex touch-manipulation items-center gap-2 rounded-xl p-2 text-left ring-2 active:scale-95",
            value === mode
              ? "bg-amber-300 text-ink ring-amber-200"
              : "bg-ink-2/85 text-white ring-white/30 hover:ring-white/60",
          )}
        >
          <MiniPattern mode={mode} className="w-9" />
          <span className="flex flex-col leading-tight">
            <span className="font-black">{WIN_MODE_LABEL[mode]}</span>
            <span className={cn("text-xs", value === mode ? "text-ink/80" : "text-white/80")}>
              {WIN_MODE_HINT[mode]}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

function StageRow({
  index,
  stage,
  open,
  canRemove,
  disabled,
  onToggle,
  onMode,
  onPrize,
  onFlush,
  onRemove,
}: {
  index: number;
  stage: Stage;
  open: boolean;
  canRemove: boolean;
  disabled: boolean;
  onToggle: () => void;
  onMode: (mode: WinMode) => void;
  onPrize: (prize: string) => void;
  onFlush: () => void;
  onRemove: () => void;
}) {
  return (
    <li className="flex flex-col gap-2 rounded-2xl bg-ink/60 p-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="w-24 text-lg font-black text-amber-300">{stageLabel(index)}</span>
        <button
          type="button"
          disabled={disabled}
          aria-expanded={open}
          onClick={onToggle}
          className="flex touch-manipulation items-center gap-2 rounded-xl bg-ink-2/85 p-2 pr-3 ring-2 ring-white/30 hover:ring-amber-300 disabled:opacity-50"
        >
          <MiniPattern mode={stage.mode} className="w-9" />
          <span className="font-black text-white">{WIN_MODE_LABEL[stage.mode]}</span>
          <span className="text-white/70">{open ? "▲" : "▼"}</span>
        </button>
        <input
          value={stage.prize}
          maxLength={PRIZE_MAX_LENGTH}
          disabled={disabled}
          onChange={(e) => onPrize(e.target.value)}
          onBlur={onFlush}
          aria-label={`Prêmio do ${stageLabel(index)}`}
          placeholder="Ex.: bolo de pote"
          className="min-w-40 flex-1 rounded-xl bg-ink px-3 py-2 text-lg text-white ring-2 ring-white/30 placeholder:text-white/50 focus:outline-none focus:ring-amber-300"
        />
        {canRemove && (
          <button
            type="button"
            disabled={disabled}
            onClick={onRemove}
            aria-label={`Remover ${stageLabel(index)}`}
            className="flex h-10 w-10 touch-manipulation items-center justify-center rounded-full bg-ink-2/85 text-xl text-white ring-1 ring-white/30 disabled:opacity-40"
          >
            <Icon name="close" />
          </button>
        )}
      </div>
      {open && <ModeGrid value={stage.mode} onPick={onMode} />}
    </li>
  );
}

/** Editor dos prêmios: de 1 a MAX_STAGES, cada um com o modo e o texto. */
function StagesEditor({
  stages,
  onChange,
  disabled,
}: {
  stages: readonly Stage[];
  onChange: (stages: Stage[]) => void;
  disabled: boolean;
}) {
  const [local, setLocal] = useState<Stage[]>(() => stages.map((s) => ({ ...s })));
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(local);
  latest.current = local;

  // Eco do servidor: só vale quando não há texto por mandar e quando ele traz algo diferente do
  // que está na tela. O servidor apara os espaços ("bolo " volta "bolo"): sem comparar já
  // limpo, o eco comeria o espaço no meio da digitação ("bolode pote").
  const serverKey = JSON.stringify(stages);
  useEffect(() => {
    if (dirty.current) return;
    const same = JSON.stringify(
      latest.current.map((st) => ({ mode: st.mode, prize: cleanPrize(st.prize) })),
    ) === serverKey;
    if (!same) setLocal(stages.map((st) => ({ ...st })));
  }, [serverKey]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!dirty.current) return;
    dirty.current = false;
    onChange(latest.current);
  };
  const commit = (next: Stage[]) => {
    setLocal(next);
    latest.current = next;
    dirty.current = false;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    onChange(next);
  };
  const editPrize = (index: number, prize: string) => {
    const next = latest.current.map((s, i) => (i === index ? { ...s, prize } : s));
    setLocal(next);
    latest.current = next;
    dirty.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, PRIZE_SEND_DELAY_MS);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            disabled={disabled}
            onClick={() => {
              setOpenIndex(null);
              commit(preset.stages.map((s) => ({ ...s })));
            }}
            className="touch-manipulation rounded-full bg-ink-2/85 px-4 py-2 font-bold text-white ring-2 ring-white/30 hover:ring-amber-300 active:scale-95 disabled:opacity-50"
          >
            {preset.label}
          </button>
        ))}
      </div>
      <ol className="flex flex-col gap-2">
        {local.map((stage, i) => (
          <StageRow
            key={i}
            index={i}
            stage={stage}
            open={openIndex === i}
            canRemove={local.length > 1}
            disabled={disabled}
            onToggle={() => setOpenIndex(openIndex === i ? null : i)}
            onMode={(mode) => {
              setOpenIndex(null);
              commit(latest.current.map((s, j) => (j === i ? { ...s, mode } : s)));
            }}
            onPrize={(prize) => editPrize(i, prize)}
            onFlush={flush}
            onRemove={() => {
              setOpenIndex(null);
              commit(latest.current.filter((_, j) => j !== i));
            }}
          />
        ))}
      </ol>
      {local.length < MAX_STAGES && (
        <BigButton
          variant="secondary"
          block={false}
          className="self-start"
          disabled={disabled}
          onClick={() => commit([...latest.current, { mode: "full", prize: "" }])}
        >
          <Icon name="star" /> Adicionar prêmio
        </BigButton>
      )}
    </div>
  );
}

/** Configurações da tela de início: prêmios em sequência e intervalo do automático. */
export function SetupOptions({
  settings,
  onConfigure,
  disabled = false,
}: {
  settings: Settings;
  onConfigure: (patch: ConfigurePatch) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h3 className="text-lg font-black uppercase tracking-wide text-white/85">
          Prêmios (em sequência)
        </h3>
        <StagesEditor
          stages={settings.stages}
          onChange={(stages) => onConfigure({ stages })}
          disabled={disabled}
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

/* ------------------------------------------------------------------ */
/* Cartelas de papel                                                   */
/* ------------------------------------------------------------------ */

/** IDs de cartela escritos à mão (separados por espaço, vírgula ou linha): válidos e inválidos. */
export function parseCardIds(raw: string): { valid: string[]; invalid: string[] } {
  const valid: string[] = [];
  const invalid: string[] = [];
  for (const token of raw.split(/[\s,;]+/).filter(Boolean)) {
    const id = normalizeCardId(token);
    if (isValidCardId(id)) {
      if (!valid.includes(id)) valid.push(id);
    } else invalid.push(token);
  }
  return { valid, invalid };
}

/** Registrar cartelas de papel: gerar novas, digitar as já impressas ou esquecer as registradas. */
export function PaperModal({
  view,
  send,
  onClose,
}: {
  view: HostView;
  send: (input: ControlInput) => void;
  onClose: () => void;
}) {
  const enabled = view.controls.canRegisterPaper;
  const room = Math.max(0, MAX_PAPER_CARDS - view.paperCount);
  const [count, setCount] = useState(Math.min(6, Math.max(1, room)));
  const [raw, setRaw] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const parsed = parseCardIds(raw);

  const generate = () => {
    const n = Math.min(room, Math.max(1, Math.floor(count) || 1));
    if (n < 1) return;
    const ids = newCardIds(n);
    send({ type: "register_paper", cardIds: ids });
    window.open(`/bingo/cartelas?ids=${ids.join(",")}`, "_blank", "noreferrer");
    setMessage(`${n} cartela${n > 1 ? "s" : ""} registrada${n > 1 ? "s" : ""}. A folha abriu em outra aba.`);
  };
  const register = () => {
    if (parsed.valid.length === 0) return;
    send({ type: "register_paper", cardIds: parsed.valid });
    setRaw("");
    setMessage(
      `${parsed.valid.length} registrada${parsed.valid.length > 1 ? "s" : ""}` +
        (parsed.invalid.length > 0 ? `; ${parsed.invalid.length} inválida(s) ignorada(s).` : "."),
    );
  };
  const field =
    "rounded-xl bg-ink px-3 py-2 text-lg text-white ring-2 ring-white/30 focus:outline-none focus:ring-amber-300 disabled:opacity-50";

  return (
    <Modal title="Cartelas de papel" onClose={onClose} className="max-w-2xl">
      <p className="text-white/85">
        Com as cartelas registradas, a TV avisa quando uma delas está por uma ou tem bingo.
      </p>
      <p className="rounded-2xl bg-ink/60 px-4 py-2 text-lg font-black text-amber-300">
        {view.paperCount} de {MAX_PAPER_CARDS} registrada{view.paperCount === 1 ? "" : "s"}
      </p>
      {!enabled && (
        <p className="text-sm text-white/80">Agora não dá para registrar cartelas.</p>
      )}

      <div className="flex flex-col gap-2 rounded-2xl bg-ink/60 p-3">
        <h3 className="font-black text-white">Gerar cartelas novas</h3>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm font-bold text-white/85">
            Quantas (1 a {MAX_PAPER_CARDS})
            <input
              type="number"
              min={1}
              max={Math.max(1, room)}
              value={count}
              onChange={(e) => setCount(Number(e.target.value) || 1)}
              disabled={!enabled}
              className={cn(field, "w-28")}
            />
          </label>
          <BigButton block={false} onClick={generate} disabled={!enabled || room < 1}>
            <Icon name="cards" /> Gerar e abrir para imprimir
          </BigButton>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-2xl bg-ink/60 p-3">
        <h3 className="font-black text-white">Já imprimi: registrar os códigos</h3>
        <textarea
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value.toUpperCase());
            setMessage(null);
          }}
          rows={3}
          disabled={!enabled}
          spellCheck={false}
          autoCapitalize="characters"
          aria-label="Códigos das cartelas"
          placeholder="K7Q2X, ABCDE, ..."
          className={cn(field, "font-mono tracking-widest")}
        />
        {parsed.invalid.length > 0 && (
          <p className="text-sm font-bold text-rose-300">
            Código inválido (são {CARD_ID_LENGTH} letras ou números): {parsed.invalid.join(", ")}
          </p>
        )}
        <BigButton
          block={false}
          variant="secondary"
          className="self-start"
          onClick={register}
          disabled={!enabled || parsed.valid.length === 0}
        >
          Registrar {parsed.valid.length > 0 ? parsed.valid.length : ""} código
          {parsed.valid.length === 1 ? "" : "s"}
        </BigButton>
      </div>

      {message && <p className="font-bold text-emerald-300">{message}</p>}

      {confirmClear ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-ink/60 p-3">
          <span className="font-bold text-white">Esquecer as {view.paperCount} registradas?</span>
          <BigButton
            block={false}
            variant="danger"
            onClick={() => {
              send({ type: "clear_paper" });
              setConfirmClear(false);
              setMessage("Cartelas esquecidas.");
            }}
          >
            Esquecer
          </BigButton>
          <BigButton block={false} variant="secondary" onClick={() => setConfirmClear(false)}>
            Cancelar
          </BigButton>
        </div>
      ) : (
        <BigButton
          block={false}
          variant="secondary"
          className="self-start"
          onClick={() => setConfirmClear(true)}
          disabled={!enabled || view.paperCount === 0}
        >
          Esquecer as registradas
        </BigButton>
      )}
    </Modal>
  );
}
