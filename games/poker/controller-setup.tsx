import type { PublicPlayer } from "@party-games/protocol";
import { BigButton, InlineAvatar, cn } from "@party-games/ui";
import { frame } from "./art";
import { LEVEL_MINUTES_CHOICES, SMALL_BLIND_CHOICES, STACK_CHOICES, TURN_SECONDS_CHOICES } from "./constants";
import { chips } from "./format";
import type { Input, MatchConfig, Mode, PlayerView } from "./types";

const MODE_TEXT: Record<Mode, { name: string; hint: string }> = {
  cash: { name: "Cash", hint: "Blinds fixos e recompra. Acaba quando o líder encerrar." },
  tournament: { name: "Torneio", hint: "Blinds sobem com o tempo. Vence quem ficar com todas as fichas." },
};

function Choices<T extends string | number | boolean>({
  label,
  values,
  current,
  format,
  onPick,
  columns,
}: {
  label: string;
  values: readonly T[];
  current: T;
  format: (value: T) => string;
  onPick: (value: T) => void;
  columns: string;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-1">
      <legend className="mb-1 text-xl text-pop-yellow">{label}</legend>
      <div className={cn("grid gap-1.5", columns)}>
        {values.map((value) => (
          <button
            key={String(value)}
            type="button"
            aria-pressed={value === current}
            onClick={() => value !== current && onPick(value)}
            className={cn(
              "min-h-11 touch-manipulation px-1 text-xl leading-tight",
              value === current && "text-ink",
            )}
            style={frame(value === current ? "turn" : "dark", "12px")}
          >
            {format(value)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function summary(config: MatchConfig): [string, string][] {
  const rows: [string, string][] = [
    ["Modo", MODE_TEXT[config.mode].name],
    ["Fichas iniciais", chips(config.startingStack)],
    ["Blinds", `${config.smallBlind}/${config.smallBlind * 2}`],
    ["Tempo por jogada", `${config.turnSeconds} s`],
  ];
  if (config.mode === "tournament") rows.push(["Nível dos blinds", `${config.levelMinutes} min`], ["Ante", config.ante ? "Sim" : "Não"]);
  return rows;
}

export function Setup({
  view,
  meId,
  players,
  sendInput,
  onRanking,
}: {
  view: PlayerView;
  meId: string;
  players: readonly PublicPlayer[];
  sendInput: (input: Input) => void;
  onRanking: () => void;
}) {
  const { config } = view;
  const ready = view.seats.length >= 2;
  const set = (change: Partial<MatchConfig>) => sendInput({ type: "set_config", config: change });
  const ranking = (
    <button type="button" onClick={onRanking} className="min-h-11 shrink-0 touch-manipulation px-4 text-lg" style={frame("blue", "12px")}>
      Ranking das mãos
    </button>
  );

  if (!view.isLeader) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-1 text-center">
        <p className="text-2xl leading-tight">O líder está escolhendo as regras…</p>
        <dl className="flex flex-col gap-1.5">
          {summary(config).map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-2 px-4 py-1.5" style={frame("plate", "12px")}>
              <dt className="text-lg text-white/80">{label}</dt>
              <dd className="text-2xl text-pop-yellow">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-lg leading-tight">{MODE_TEXT[config.mode].hint}</p>
        <ul className="flex flex-wrap justify-center gap-1.5">
          {view.seats.map((seat) => {
            const player = players.find((p) => p.id === seat.playerId);
            return (
              <li key={seat.playerId} className="flex items-center gap-1 rounded-full bg-ink-3 px-3 py-1 text-lg">
                {player && <InlineAvatar player={player} />}
                {seat.playerId === meId ? "Você" : (player?.name ?? "Jogador")}
              </li>
            );
          })}
        </ul>
        {ranking}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-1">
        <Choices label="Modo" columns="grid-cols-2" values={["cash", "tournament"] as const} current={config.mode} format={(m) => MODE_TEXT[m].name} onPick={(mode) => set({ mode })} />
        <p className="-mt-2 text-lg leading-tight">{MODE_TEXT[config.mode].hint}</p>
        <Choices label="Fichas iniciais" columns="grid-cols-3" values={STACK_CHOICES} current={config.startingStack} format={chips} onPick={(startingStack) => set({ startingStack })} />
        <Choices
          label={config.mode === "cash" ? "Blinds" : "Blinds iniciais"}
          columns="grid-cols-4"
          values={SMALL_BLIND_CHOICES}
          current={config.smallBlind}
          format={(small) => `${small}/${Number(small) * 2}`}
          onPick={(smallBlind) => set({ smallBlind })}
        />
        <Choices label="Segundos por jogada" columns="grid-cols-5" values={TURN_SECONDS_CHOICES} current={config.turnSeconds} format={String} onPick={(turnSeconds) => set({ turnSeconds })} />
        {config.mode === "tournament" && (
          <>
            <Choices label="Minutos por nível" columns="grid-cols-5" values={LEVEL_MINUTES_CHOICES} current={config.levelMinutes} format={String} onPick={(levelMinutes) => set({ levelMinutes })} />
            <Choices label="Ante" columns="grid-cols-2" values={[false, true] as const} current={config.ante} format={(on) => (on ? "Com ante" : "Sem ante")} onPick={(ante) => set({ ante })} />
          </>
        )}
        {ranking}
      </div>
      <div className="shrink-0 pb-2">
        <BigButton className="min-h-0! h-13 py-0! shadow-none!" style={frame(ready ? "green" : "off")} disabled={!ready} onClick={() => sendInput({ type: "start" })}>
          {ready ? "Começar" : "Falta mais 1 jogador"}
        </BigButton>
      </div>
    </div>
  );
}
