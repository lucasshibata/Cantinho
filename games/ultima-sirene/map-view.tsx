"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Bus, CityArt, EntranceBlock, GateBlock } from "./city-art";
import { WALK_MS } from "./constants";
import { DoorMark } from "./host-doors";
import { HordeOverlay } from "./host-horde";
import { GATE_TILE, entranceLetter } from "./host-logic";
import { PlaceTile, type Flash } from "./host-place";
import {
  layoutOf,
  doorBetween,
  isPassable,
  neighbors,
  placeOf,
  type Layout,
  type PlaceId,
} from "./map";
import { useWalking, WalkLayer } from "./host-walk";
import type { HostView, LogEntry } from "./types";
import { playerWalks, zombieWalks } from "./walks";

/** Which places light up for what is being shown. Arrivals win over bites, bites over noise. */
function flashes(events: readonly LogEntry[]): Partial<Record<PlaceId, Flash>> {
  const found: Partial<Record<PlaceId, Flash>> = {};
  for (const e of events) {
    if (e.type === "screamed" || e.type === "alarm" || e.type === "shouted" || e.type === "decoy" || e.type === "watched")
      found[e.place] ??= "noise";
    if (e.type === "attacked" || e.type === "molotov" || e.type === "bitten")
      found[e.place] = "hit";
    if (e.type === "zombie_card") found[e.place] = "arrive";
  }
  return found;
}

/** Where who has the turn can go now: the neighbours without a closed door in the way. */
function reachable(view: HostView, layout: Layout): ReadonlySet<PlaceId> {
  const mover = view.survivors.find((s) => s.playerId === view.turn);
  if (!mover || mover.status !== "standing" || mover.energy === 0) return new Set();
  return new Set(
    neighbors(layout, mover.place).filter((to) =>
      isPassable(doorBetween(view.doors, mover.place, to)),
    ),
  );
}

interface MapProps {
  view: HostView;
  players: readonly PublicPlayer[];
  /** Events of the current horde step. */
  horde: readonly LogEntry[];
  /** The notice on the screen, and the card of the group arriving now. */
  shown: readonly LogEntry[];
}

/** Room around the board (rem, both sides) for the half of the gate block that sticks out. */
const MARGIN = { x: GATE_TILE.width + 0.8, y: GATE_TILE.height + 0.8 };

/** On a map of three rows the blocks are smaller: so is everything over them. */
const TALL_SCALE = 0.8;
export const isTall = (layout: Layout): boolean => layout.rows > 2;

export function MapView({ view, players, horde, shown }: MapProps) {
  const layout = layoutOf(view);
  // The arrivals light up one at a time, with their cards.
  const lit = flashes([...horde.filter((e) => e.type !== "zombie_card"), ...shown]);
  const hits = new Map<string, number>();
  for (const e of horde)
    if (e.type === "door_hit") hits.set(e.door, (hits.get(e.door) ?? 0) + e.damage);
  const open = reachable(view, layout);
  const horded = useWalking(view.log, "zombies_moved", WALK_MS.zombies);
  const stepped = useWalking(view.log, "moved", WALK_MS.player);
  const zombiesOut = zombieWalks(horded.events);
  const playersOut = playerWalks(stepped.events);
  // Who is walking has no standing piece until they get there.
  const away = new Set(zombiesOut.flatMap((w) => w.ids));
  const standing = view.zombies.filter((z) => !away.has(z.id));
  const walking = new Set(playersOut.map((w) => w.playerId));
  const searched = new Set(view.survivors.find((s) => s.playerId === view.turn)?.searched);
  const unexplored = new Set<string>(view.unexplored);
  const ratio = layout.columns / layout.rows;
  const scale = isTall(layout) ? TALL_SCALE : 1;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 items-center justify-center [container-type:size]">
      <div
        className="relative shrink-0"
        style={{
          aspectRatio: `${layout.columns} / ${layout.rows}`,
          width: `min(calc(100cqw / ${scale} - ${MARGIN.x}rem), calc((100cqh / ${scale} - ${MARGIN.y}rem) * ${ratio}))`,
          transform: scale === 1 ? undefined : `scale(${scale})`,
        }}
      >
        <CityArt layout={layout} />
        {view.mission === "bus" && <Bus layout={layout} />}
        {/* Under the places: they never hide who is there. */}
        {view.gate && <GateBlock layout={layout} place={view.gate} escape={view.progress.escape} />}
        {view.entrances.map((place) => (
          <EntranceBlock
            key={place}
            layout={layout}
            place={place}
            letter={entranceLetter(view.entrances, place)}
            groups={view.places.find((p) => p.id === place)?.groups ?? 0}
          />
        ))}
        {view.places.map((info) => {
          const box = layout.areas[info.id];
          const { building } = placeOf(info.id);
          return box ? (
            <PlaceTile
              key={info.id}
              info={info}
              mission={view.mission}
              layout={layout}
              box={box}
              blocked={view.gate === info.id || view.entrances.includes(info.id)}
              dark={building !== null && unexplored.has(building)}
              reachable={open.has(info.id)}
              searched={searched.has(info.id)}
              turn={view.turn}
              survivors={view.survivors}
              walking={walking}
              zombies={standing}
              players={players}
              flash={lit[info.id] ?? null}
            />
          ) : null;
        })}
        {layout.links.map((link) => {
          const door = doorBetween(view.doors, link.a, link.b);
          return link.door && door ? (
            <DoorMark
              key={door.id}
              door={door}
              layout={layout}
              at={link.door}
              hit={hits.get(door.id) ?? null}
            />
          ) : null;
        })}
        <WalkLayer
          zombieSeq={horded.seq}
          playerSeq={stepped.seq}
          zombies={zombiesOut}
          survivors={playersOut}
          layout={layout}
          players={players}
        />
        <HordeOverlay key={view.stepSeq} events={horde} layout={layout} players={players} />
      </div>
    </div>
  );
}
