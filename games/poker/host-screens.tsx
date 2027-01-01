import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { ART, STACK_CHIP, chipArt, frame, mascotArt, medalArt } from "./art";
import { chips } from "./format";
import { Picture } from "./look";
import { joinNames } from "./text";
import type { HostView, StandingLine } from "./types";

type ById = ReadonlyMap<string, PublicPlayer>;

/** "+350", "-200", "0". */
export function signed(amount: number): string {
  return amount > 0 ? `+${chips(amount)}` : amount < 0 ? `-${chips(-amount)}` : "0";
}

const SCREEN = "flex h-full flex-col items-center justify-center gap-[2em] text-center";

function Seated({ view, byId }: { view: HostView; byId: ById }) {
  return (
    <ul className="flex max-w-[76em] flex-wrap justify-center gap-[1em]">
      {view.seats.map((seat) => {
        const player = byId.get(seat.playerId);
        return (
          <li
            key={seat.playerId}
            className="flex w-[18em] items-center gap-[0.6em] px-[1em] py-[0.7em] text-left"
            style={frame("plate", "1.2em")}
          >
            {player && (
              <InlineAvatar
                player={player}
                className={cn("text-[2.6em]", !player.connected && "opacity-40 grayscale")}
              />
            )}
            <span className="min-w-0 flex-1 leading-none">
              <span className="block truncate text-[1.7em] leading-[1.1]">
                {player?.name ?? "Saiu"}
              </span>
              <span className="flex items-center gap-[0.3em] text-[1.4em] tabular-nums">
                <Picture src={chipArt(seat.stack, view.blinds.big)} className="size-[1.1em]" /> {chips(seat.stack)}
                {player && !player.connected && <Icon name="plug" label="Sem conexão" />}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function Setup({ view, byId }: { view: HostView; byId: ById }) {
  const { config } = view;
  const tournament = config.mode === "tournament";
  const rules: [string, string][] = [
    ["Modo", tournament ? "Torneio" : "Cash"],
    ["Fichas iniciais", chips(config.startingStack)],
    ["Blinds", `${chips(config.smallBlind)}/${chips(config.smallBlind * 2)}`],
    ["Tempo por jogada", `${config.turnSeconds} s`],
    ...(tournament
      ? ([
          ["Blinds sobem a cada", `${config.levelMinutes} min`],
          ["Ante", config.ante ? "Ligado" : "Desligado"],
        ] as [string, string][])
      : []),
  ];
  return (
    <div className={SCREEN}>
      <h2 className="px-[1em] text-[3.4em] text-pop-yellow" style={frame("title", "0.6em")}>
        O líder está escolhendo
      </h2>
      <dl className="flex max-w-[76em] flex-wrap justify-center gap-[1em]">
        {rules.map(([label, value]) => (
          <div
            key={label}
            className="min-w-[14em] px-[1.6em] py-[0.7em]"
            style={frame("panel", "1.6em")}
          >
            <dt className="text-[1.4em] text-pop-cyan">{label}</dt>
            <dd className="text-[2.6em] leading-[1.15]">{value}</dd>
          </div>
        ))}
      </dl>
      <Seated view={view} byId={byId} />
    </div>
  );
}

export function Waiting({ view, byId }: { view: HostView; byId: ById }) {
  return (
    <div className={SCREEN}>
      <h2 className="px-[1em] text-[3.4em] text-pop-yellow" style={frame("title", "0.6em")}>
        Esperando jogadores com fichas
      </h2>
      <p className="rounded-full bg-ink/85 px-[1em] text-[1.8em]">
        Recompre ou volte à mesa pelo celular
      </p>
      <Seated view={view} byId={byId} />
    </div>
  );
}

function Line({
  line,
  player,
  tournament,
}: {
  line: StandingLine;
  player: PublicPlayer | undefined;
  tournament: boolean;
}) {
  const first = line.place === 1;
  const medal = medalArt(line.place);
  return (
    <li
      className={cn(
        "flex w-[41em] items-center gap-[0.6em] px-[1.2em] py-[0.4em]",
      )}
      style={frame(first ? "green" : "plate", "1.2em")}
    >
      <span className="relative grid h-[3.6em] w-[4em] shrink-0 place-items-center tabular-nums">
        {medal && <Picture src={medal} className="absolute -bottom-[0.4em] h-[4.6em]" />}
        <span className={cn("relative text-[2em] leading-none", medal ? "top-[0.45em] text-[1.5em] text-ink" : "text-pop-yellow")}>{line.place}º</span>
      </span>
      {player ? (
        <InlineAvatar player={player} className="text-[2.4em]" />
      ) : (
        <Icon name="exit" className="text-[2.4em]" />
      )}
      <span className="min-w-0 flex-1 truncate text-left text-[1.8em]">
        {player?.name ?? "Saiu"}
        {first && tournament && (
          <Picture src={ART.crown} className="ml-[0.3em] inline h-[1.1em]" />
        )}
      </span>
      <span className="flex items-center gap-[0.3em] text-[1.6em] tabular-nums">
        <Picture src={STACK_CHIP} className="inline-block size-[1em] align-[-0.12em]" /> {chips(line.chips)}
      </span>
      {line.net !== null && (
        <span
          className={cn(
            "w-[4.5em] text-right text-[1.6em] tabular-nums",
            line.net > 0 ? "text-pop-lime" : line.net < 0 ? "text-rose-300" : "text-white",
          )}
        >
          {signed(line.net)}
        </span>
      )}
    </li>
  );
}

export function Final({ view, byId }: { view: HostView; byId: ById }) {
  const standings = view.standings ?? [];
  const tournament = view.config.mode === "tournament";
  const champions = standings
    .filter((l) => l.place === 1)
    .map((l) => byId.get(l.playerId)?.name ?? "Jogador");
  const title =
    champions.length === 0
      ? "Fim da partida"
      : tournament
        ? `${joinNames(champions)} ${champions.length > 1 ? "dividem o título" : "venceu o torneio"}!`
        : "Fim da partida";
  const half = Math.ceil(standings.length / 2);
  const columns =
    standings.length > 5 ? [standings.slice(0, half), standings.slice(half)] : [standings];
  return (
    <div className={SCREEN}>
      <Picture src={ART.confetti} className="absolute left-[2em] top-0 size-[14em]" />
      <Picture src={ART.confetti} className="absolute right-[2em] top-0 size-[14em] -scale-x-100" />
      <Picture src={mascotArt("campea")} className="absolute -left-[9em] bottom-[-0.5em] size-[17em]" />
      <h2 className="flex max-w-[80em] animate-pop-in items-center gap-[0.4em] px-[1em] text-[3.4em] text-pop-yellow" style={frame("title", "0.6em")}>
        <Picture src={ART.trophy} className="-my-[0.4em] h-[1.7em]" /> {title}
      </h2>
      <div className="flex items-start gap-[2em]">
        {columns.map((lines, i) => (
          <ol key={i} className="flex flex-col gap-[0.8em]">
            {lines.map((line) => (
              <Line
                key={line.playerId}
                line={line}
                player={byId.get(line.playerId)}
                tournament={tournament}
              />
            ))}
          </ol>
        ))}
      </div>
    </div>
  );
}

export function Paused({ view }: { view: HostView }) {
  if (!view.paused) return null;
  return (
    <div
      className="absolute inset-0 z-30 grid place-items-center rounded-[2em] bg-ink/70"
      role="status"
    >
      <div className="flex animate-pop-in flex-col items-center gap-[0.5em] px-[4em] py-[2em] text-center" style={frame("panel", "2.4em")}>
        <Picture src={ART.hourglass} className="h-[8em]" />
        <p className="text-[4.5em] leading-none text-pop-yellow">Partida pausada</p>
        <p className="text-[2em]">
          {view.paused === "tv" ? "Reconectando a TV" : "O líder pausou o jogo"}
        </p>
      </div>
    </div>
  );
}
