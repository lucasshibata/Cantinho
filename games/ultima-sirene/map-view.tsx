"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { CityArt } from "./city-art";
import { DoorMark } from "./host-doors";
import { HordeOverlay } from "./host-horde";
import { PlaceTile, type Flash } from "./host-place";
import { MISSIONS, doorBetween, type PlaceId } from "./map";
import type { HostView, LogEntry } from "./types";

/** Which places light up for what is being shown. Arrivals win over bites, bites over noise. */
function flashes(events: readonly LogEntry[]): Partial<Record<PlaceId, Flash>> {
  const found: Partial<Record<PlaceId, Flash>> = {};
  for (const e of events) {
    if (e.type === "screamed" || e.type === "alarm" || e.type === "shouted")
      found[e.place] ??= "noise";
    if (e.type === "attacked" || e.type === "molotov" || e.type === "bitten" || e.type === "woke")
      found[e.place] = "hit";
    if (e.type === "arrived") found[e.place] = "arrive";
  }
  return found;
}

interface MapProps {
  view: HostView;
  players: readonly PublicPlayer[];
  /** Events of the current horde step. */
  horde: readonly LogEntry[];
  /** The notice on the screen in the phase of the survivors. */
  notice: LogEntry | null;
}

export function MapView({ view, players, horde, notice }: MapProps) {
  const { layout } = MISSIONS[view.mission];
  const lit = flashes(notice ? [notice, ...horde] : horde);
  const hits = new Map<string, number>();
  for (const e of horde)
    if (e.type === "door_hit") hits.set(e.door, (hits.get(e.door) ?? 0) + e.damage);

  return (
    <div
      className="relative mx-auto w-full shrink-0"
      style={{
        aspectRatio: `${layout.columns} / ${layout.rows}`,
        // Leaves room for the news below the map.
        maxWidth: `calc((100dvh - 14rem) * ${layout.columns / layout.rows})`,
      }}
    >
      <CityArt layout={layout} />
      {view.places.map((info) => {
        const box = layout.areas[info.id];
        return box ? (
          <PlaceTile
            key={info.id}
            info={info}
            layout={layout}
            box={box}
            entrance={view.entrances.includes(info.id)}
            survivors={view.survivors}
            zombies={view.zombies}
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
      <HordeOverlay key={view.stepSeq} events={horde} layout={layout} players={players} />
    </div>
  );
}
