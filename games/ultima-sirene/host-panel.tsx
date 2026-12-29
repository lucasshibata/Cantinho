"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import { CHARACTERS, LAST_CALL_MS, isMissionItem } from "./constants";
import { ItemGlyph } from "./glyphs";
import { Face, nameIn, playerOf, useCountdown } from "./host-common";
import { PARTS, broadcastText, eventText, nextStep } from "./host-logic";
import { MISSIONS } from "./map";
import type { HordeStep, HostView, SurvivorInfo } from "./types";

const STEP_TEXT: Record<HordeStep, { title: string; detail: string }> = {
  shout: { title: "Gritos!", detail: "Os Gritadores chamam os outros" },
  attack: { title: "Ataque!", detail: "Quem está junto morde" },
  move: { title: "Avanço", detail: "Os zumbis andam e batem nas portas" },
  arrive: { title: "Chegada", detail: "Novos zumbis entram na cidade" },
};

const BOX = "rounded-2xl bg-ink/85 px-[0.8rem] py-[0.4rem]";

function RoundBox({ view }: { view: HostView }) {
  const left = useCountdown(view.remainingMs, view.stepSeq);
  const horde = view.phase === "horde" && view.hordeStep ? STEP_TEXT[view.hordeStep] : null;
  const last = left !== null && left <= LAST_CALL_MS;
  const seconds = Math.ceil((left ?? 0) / 1000);
  return (
    <div className={cn(BOX, "shrink-0", horde && "bg-rose-700")}>
      <div className="flex items-center justify-between gap-[0.5rem] text-[1.6rem] leading-tight">
        <span>
          Rodada {view.round} de {view.rounds}
        </span>
        {!horde && left !== null && (
          <span
            role="timer"
            className={cn(
              "flex items-center gap-[0.3rem] text-[2.4rem] leading-none tabular-nums",
              last && "text-rose-400 motion-safe:animate-pulse",
            )}
          >
            <Icon name="timer" />
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
          </span>
        )}
      </div>
      {horde && (
        <div key={view.stepSeq} className="animate-pop-in motion-reduce:animate-none">
          <p className="text-[2.6rem] leading-none text-pop-yellow">{horde.title}</p>
          <p className="text-[1.2rem] leading-tight">{horde.detail}</p>
        </div>
      )}
    </div>
  );
}

function MissionBox({ view }: { view: HostView }) {
  const { installed, broadcast } = view.progress;
  return (
    <div className={cn(BOX, "shrink-0")}>
      <p className="text-[1.5rem] leading-tight text-pop-yellow">{MISSIONS[view.mission].name}</p>
      <p className="flex flex-wrap items-center gap-x-[1rem] text-[1.25rem] leading-tight">
        <span className="flex items-center gap-[0.2rem]">
          {Array.from({ length: PARTS }, (_, i) => (
            <ItemGlyph
              key={i}
              kind="antenna"
              className={cn("size-[1.8rem]", i < installed ? "text-pop-lime" : "text-white/30")}
            />
          ))}
          Peças: {installed}/{PARTS}
        </span>
        {broadcast && (
          <span className="flex items-center gap-[0.2rem] text-pop-cyan">
            <Icon name="signal" />
            Transmissão {broadcastText(broadcast.held)}
          </span>
        )}
      </p>
      <p className="text-[1.2rem] leading-tight text-white/90">{nextStep(view)}</p>
    </div>
  );
}

const STATUS_CLASS = { standing: "", down: "ring-2 ring-rose-500", dead: "opacity-50" } as const;

function SurvivorRow({
  survivor,
  player,
  dense,
}: {
  survivor: SurvivorInfo;
  player: PublicPlayer | undefined;
  dense: boolean;
}) {
  const { status } = survivor;
  return (
    <li
      className={cn(
        BOX,
        "flex items-center gap-[0.5rem]",
        dense && "py-[0.15rem]",
        STATUS_CLASS[status],
      )}
    >
      <Face player={player} className={cn("text-[1.9rem]", status !== "standing" && "grayscale")} />
      <div className="min-w-0 flex-1 text-[1.2rem] leading-tight">
        <p className="flex gap-[0.4rem]">
          <span className="min-w-0 truncate">{player?.name ?? "Jogador"}</span>
          <span className="shrink-0 text-white/65">{CHARACTERS[survivor.character].name}</span>
        </p>
        <p className="flex items-center gap-[0.6rem] tabular-nums">
          {status === "standing" && (
            <>
              <span className="flex items-center gap-[0.15rem] text-rose-400">
                <Icon name="heart" label="Vida" />
                {survivor.health}/{survivor.maxHealth}
              </span>
              <span className="flex items-center gap-[0.15rem] text-pop-yellow">
                <Icon name="zap" label="Energia" />
                {survivor.energy}
              </span>
            </>
          )}
          {status === "down" && (
            <span className="text-rose-400">
              Caído:{" "}
              {survivor.roundsToLive === 1
                ? "última rodada"
                : `${survivor.roundsToLive ?? 0} rodadas`}
            </span>
          )}
          {status === "dead" && <span>Morto</span>}
          {survivor.items
            .filter((item) => isMissionItem(item.kind))
            .map((item) => (
              <ItemGlyph key={item.id} kind={item.kind} className="size-[1.4rem] text-pop-yellow" />
            ))}
        </p>
      </div>
      {player && !player.connected && (
        <Icon name="plug" label="Desconectado" className="text-[1.6rem] text-amber-400" />
      )}
      {survivor.ready && status === "standing" && (
        <Icon name="checkCircle" label="Pronto" className="text-[1.8rem] text-pop-lime" />
      )}
    </li>
  );
}

/** What just happened, below the map. */
export function Feed({ view, players }: { view: HostView; players: readonly PublicPlayer[] }) {
  const nameOf = nameIn(players);
  const lines = view.log
    .slice(-12)
    .reverse()
    .flatMap((e) => {
      const text = eventText(e, nameOf);
      return text ? [{ seq: e.seq, text }] : [];
    });
  return (
    <ul className={cn(BOX, "min-h-0 w-full flex-1 columns-2 gap-[1.5rem] overflow-hidden text-[1.2rem] leading-tight")}>
      {lines.map((line, i) => (
        <li key={line.seq} className={cn("truncate", i > 0 && "text-white/65")}>
          {line.text}
        </li>
      ))}
    </ul>
  );
}

export function SidePanel({ view, players }: { view: HostView; players: readonly PublicPlayer[] }) {
  return (
    <aside className="flex h-full min-h-0 w-[25rem] shrink-0 flex-col gap-[0.4rem]">
      <RoundBox view={view} />
      <MissionBox view={view} />
      <ul className="flex shrink-0 flex-col gap-[0.25rem]">
        {view.survivors.map((s) => (
          <SurvivorRow
            key={s.playerId}
            survivor={s}
            player={playerOf(players, s.playerId)}
            dense={view.survivors.length > 4}
          />
        ))}
      </ul>
    </aside>
  );
}
