import { cn } from "@party-games/ui";
import { MAPS, type MapId } from "./map";

/** The outline of a map, one square per block. The caller gives the width; `currentColor` fills it. */
export function MapShape({ map, className }: { map: MapId; className?: string }) {
  const { columns, rows, blocks } = MAPS[map].layout;
  return (
    <span
      aria-hidden="true"
      className={cn("grid gap-[6%]", className)}
      style={{ gridTemplateColumns: `repeat(${columns}, 1fr)`, aspectRatio: `${columns} / ${rows}` }}
    >
      {blocks.map((id, i) => (
        <span key={i} className={cn(id && "rounded-[15%] bg-current")} />
      ))}
    </span>
  );
}
