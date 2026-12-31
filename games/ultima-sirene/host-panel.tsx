"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import { CHARACTERS, DANGERS, DIFFICULTIES, EVENTS, isMissionItem, RESEARCHES, SAMPLE_KINDS } from "./constants";
import { ActionIcon, EventArt, ItemGlyph, PerkArt, SurvivorFace, ZombieGlyph } from "./glyphs";
import { Face, nameIn, playerOf } from "./host-common";
import { broadcastText, eventText, nextStep, roundEventText } from "./host-logic";
import { MISSIONS } from "./map";
import { DANGER_CLASS } from "./theme";
import type { HordeStep, HostView, SurvivorInfo } from "./types";

const STEP_TEXT: Record<HordeStep, { title: string; detail: string }> = {
  shout: { title: "Gritos!", detail: "Os Gritadores chamam os outros" },
  attack: { title: "Ataque!", detail: "Quem está junto morde" },
  move: { title: "Avanço", detail: "Os zumbis andam e batem nas portas" },
  arrive: { title: "Chegada", detail: "Novos zumbis entram na cidade" },
};

const BOX = "rounded-2xl bg-ink/85 px-[0.8rem] py-[0.4rem]";

function RoundBox({ view, players }: { view: HostView; players: readonly PublicPlayer[] }) {
  const horde = view.phase === "horde" && view.hordeStep ? STEP_TEXT[view.hordeStep] : null;
  return (
    <div className={cn(BOX, "shrink-0", horde && "bg-rose-700")}>
      <p className="text-[1.6rem] leading-tight">
        Rodada {view.round}
        <span
          className={cn(
            "ml-[0.5rem] rounded-md px-[0.4rem] text-[1.3rem]",
            DANGER_CLASS[view.hordeDanger - 1],
          )}
        >
          Perigo {DANGERS[view.hordeDanger - 1]?.name.toLowerCase()}
        </span>
      </p>
      {view.turn && (
        <p className="flex items-center gap-[0.4rem] text-[1.6rem] leading-tight text-pop-yellow">
          <Face player={playerOf(players, view.turn)} />
          <span className="truncate">Vez de {nameIn(players)(view.turn)}</span>
        </p>
      )}
      {horde && (
        <div key={view.stepSeq} className="animate-pop-in motion-reduce:animate-none">
          <p className="text-[2.6rem] leading-none text-pop-yellow">{horde.title}</p>
          <p className="text-[1.2rem] leading-tight">{horde.detail}</p>
        </div>
      )}
    </div>
  );
}

/** The event of the round, for as long as it lasts. */
function EventBox({ view }: { view: HostView }) {
  if (!view.event) return null;
  const { id, place } = view.event;
  return (
    <div className={cn(BOX, "flex shrink-0 items-center gap-[0.6rem] bg-indigo-700")}>
      <EventArt id={id} className="size-[3.2rem] rounded-lg bg-[#c5c8e6] p-[0.2rem]" />
      <div className="min-w-0">
        <p className="text-[1.4rem] leading-tight text-pop-yellow">{EVENTS[id].name}</p>
        <p className="text-[1.15rem] leading-tight">{roundEventText(id, place, view.entrances)}</p>
      </div>
    </div>
  );
}

/** Still missing: faded. */
const doneLook = (done: boolean) => (done ? "ring-2 ring-pop-lime" : "opacity-45 grayscale");

/** What was delivered, and the counter of each mission. */
function MissionProgress({ view }: { view: HostView }) {
  const { id, installed, broadcast, escape, samples, research } = view.progress;
  const { items, total } = MISSIONS[id];
  const kinds = items.length > 0 ? items.map((i) => i.kind) : Array.from({ length: total }, () => "sample" as const);
  return (
    <p className="flex flex-wrap items-center gap-x-[1rem] text-[1.25rem] leading-tight">
      {id === "sample" && installed < total && (
        <span className="flex items-center gap-[0.2rem]">
          {SAMPLE_KINDS.map((kind) => (
            <ZombieGlyph key={kind} kind={kind} className={cn("size-[1.8rem]", doneLook(samples.includes(kind)))} />
          ))}
        </span>
      )}
      <span className="flex items-center gap-[0.2rem]">
        {kinds.map((kind, i) => (
          <ItemGlyph key={i} kind={kind} className={cn("size-[1.8rem]", doneLook(i < installed))} />
        ))}
        {installed}/{total}
      </span>
      {broadcast && !escape && (
        <span className="flex items-center gap-[0.2rem] text-pop-cyan">
          <Icon name="signal" />
          Transmissão {broadcastText(broadcast.held)}
        </span>
      )}
      {id === "sample" && installed >= total && !escape && (
        <span className="flex items-center gap-[0.2rem] text-pop-cyan">
          <Icon name="flask" />
          Pesquisa {research} de {RESEARCHES}
        </span>
      )}
    </p>
  );
}

function MissionBox({ view }: { view: HostView }) {
  return (
    <div className={cn(BOX, "shrink-0")}>
      <p className="text-[1.5rem] leading-tight text-pop-yellow">
        {MISSIONS[view.mission].name}
        {view.difficulty !== "normal" && (
          <span className="ml-[0.5rem] text-[1.2rem] text-white/70">{DIFFICULTIES[view.difficulty].name}</span>
        )}
      </p>
      <MissionProgress view={view} />
      <p className="text-[1.2rem] leading-tight text-white/90">{nextStep(view)}</p>
    </div>
  );
}

const STATUS_CLASS = { standing: "", down: "ring-2 ring-rose-500", dead: "opacity-50" } as const;

function SurvivorRow({
  survivor,
  player,
  dense,
  playing,
  substitute,
}: {
  /** Who plays for this one, disconnected. */
  substitute: string | null;
  survivor: SurvivorInfo;
  player: PublicPlayer | undefined;
  dense: boolean;
  /** Has the turn. */
  playing: boolean;
}) {
  const { status } = survivor;
  return (
    <li
      className={cn(
        BOX,
        "flex items-center gap-[0.5rem]",
        dense && "py-[0.15rem]",
        STATUS_CLASS[status],
        playing && "ring-4 ring-pop-yellow",
      )}
    >
      <Face player={player} className={cn("text-[1.9rem]", status !== "standing" && "grayscale")} />
      <SurvivorFace
        id={survivor.character}
        className={cn("size-[2.8rem]", status !== "standing" && "grayscale")}
      />
      <div className="min-w-0 flex-1 text-[1.2rem] leading-tight">
        <p className="flex gap-[0.4rem]">
          <span className="min-w-0 truncate">{player?.name ?? "Jogador"}</span>
          <span className="shrink-0 text-white/65">
            {substitute ? `com ${substitute}` : CHARACTERS[survivor.character].name}
          </span>
        </p>
        <p className="flex items-center gap-[0.6rem] tabular-nums">
          {status === "standing" && (
            <>
              <span className="flex items-center gap-[0.15rem] text-rose-400">
                <ActionIcon id="health" label="Vida" />
                {survivor.health}/{survivor.maxHealth}
              </span>
              <span className="flex items-center gap-[0.15rem] text-pop-yellow">
                <ActionIcon id="energy" label="Energia" />
                {survivor.energy}
              </span>
              <span className={cn("rounded-md px-[0.3rem]", DANGER_CLASS[survivor.danger - 1])}>
                Nível {survivor.level}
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
          {status === "dead" && <span>Morto, de vigia</span>}
          {survivor.perk && status !== "dead" && (
            <PerkArt id={survivor.perk} className="size-[1.5rem]" />
          )}
          {survivor.items
            .filter((item) => isMissionItem(item.kind))
            .map((item) => (
              <ItemGlyph key={item.id} kind={item.kind} className="size-[1.6rem]" />
            ))}
        </p>
      </div>
      {player && !player.connected && (
        <Icon name="plug" label="Desconectado" className="text-[1.6rem] text-amber-400" />
      )}
      {survivor.done && status === "standing" && (
        <Icon name="checkCircle" label="Já jogou" className="text-[1.8rem] text-pop-lime" />
      )}
    </li>
  );
}

/** What just happened, below the players: newest on top, cut where the space ends. */
function Feed({ view, players }: { view: HostView; players: readonly PublicPlayer[] }) {
  const nameOf = nameIn(players);
  const lines = view.log
    .slice(-20)
    .reverse()
    .flatMap((e) => {
      const text = eventText(e, nameOf, view.entrances);
      return text ? [{ seq: e.seq, text }] : [];
    });
  return (
    <ul className={cn(BOX, "min-h-0 w-full flex-1 overflow-hidden text-[1.2rem] leading-tight")}>
      {lines.map((line, i) => (
        <li key={line.seq} className={cn("line-clamp-2", i > 0 && "text-white/65")}>
          {line.text}
        </li>
      ))}
    </ul>
  );
}

const inTurnOrder = (view: HostView): SurvivorInfo[] =>
  view.turnOrder.flatMap((id) => view.survivors.find((s) => s.playerId === id) ?? []);

export function SidePanel({ view, players }: { view: HostView; players: readonly PublicPlayer[] }) {
  return (
    <aside className="flex h-full min-h-0 w-[25rem] shrink-0 flex-col gap-[0.4rem]">
      <RoundBox view={view} players={players} />
      <EventBox view={view} />
      <MissionBox view={view} />
      <ul className="flex shrink-0 flex-col gap-[0.25rem]">
        {inTurnOrder(view).map((s) => (
          <SurvivorRow
            key={s.playerId}
            survivor={s}
            player={playerOf(players, s.playerId)}
            dense={view.survivors.length > 4}
            playing={view.turn === s.playerId}
            substitute={s.controlledBy && nameIn(players)(s.controlledBy)}
          />
        ))}
      </ul>
      <Feed view={view} players={players} />
    </aside>
  );
}
