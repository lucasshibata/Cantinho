/**
 * The boards of Ventania: pointy-top hexagonal isles in rows. A CLOUD exists only where exactly 3
 * isles meet (so every base touches 3 isles), and a cloud bridge (EDGE) links 2 neighbour clouds.
 * Pure and fixed: what is drawn per match is the resource and the number of each isle
 * (`State.isles`). Ids are only unique inside one board.
 */
export type MapSize = "small" | "large";

export interface Point {
  x: number;
  y: number;
}
export interface Isle extends Point {
  /** `i<row>-<col>`. */
  id: string;
  /** Clouds around it (3 to 6; the ones on the rim have fewer). */
  clouds: readonly string[];
  /** Isles that share a side with it. */
  neighbours: readonly string[];
}
export interface Cloud extends Point {
  /** `c<n>`. */
  id: string;
  /** Always 3. */
  isles: readonly string[];
  /** Edges that leave it (2 or 3). */
  edges: readonly string[];
  /** Clouds one edge away. */
  neighbours: readonly string[];
}
export interface Edge {
  /** `<cloudA>~<cloudB>`. */
  id: string;
  a: string;
  b: string;
}
export interface GameMap {
  size: MapSize;
  isles: readonly Isle[];
  clouds: readonly Cloud[];
  edges: readonly Edge[];
  /** The Guardian's cave: produces nothing. */
  lairId: string;
  /** Center to corner of a hexagon, in map units. */
  hexRadius: number;
  isle(id: string): Isle | undefined;
  cloud(id: string): Cloud | undefined;
  edge(id: string): Edge | undefined;
}

/** Drawing area: a square centered on (0, 0), from -MAP_HALF to MAP_HALF. */
export const MAP_HALF = 500;

/**
 * The cave is the exact center. A smaller board could run out of clouds during the placement (2
 * bases for each player, never side by side): see map.test.ts.
 */
const ROWS: Record<MapSize, { rows: readonly number[]; lair: string; hexRadius: number }> = {
  small: { rows: [5, 4, 5, 4, 5], lair: "i2-2", hexRadius: 113 },
  large: { rows: [4, 5, 4, 5, 4, 5, 4], lair: "i3-2", hexRadius: 88 },
};

function buildMap(size: MapSize): GameMap {
  const { rows, lair, hexRadius: r } = ROWS[size];
  const width = Math.sqrt(3) * r;
  const centers = rows.flatMap((count, row) =>
    Array.from({ length: count }, (_, col) => ({
      id: `i${row}-${col}`,
      x: (col - (count - 1) / 2) * width,
      y: (row - (rows.length - 1) / 2) * 1.5 * r,
    })),
  );
  const corners = new Map<string, Point & { isles: string[] }>();
  for (const isle of centers) {
    for (let k = 0; k < 6; k++) {
      const angle = ((60 * k - 90) * Math.PI) / 180;
      const x = isle.x + r * Math.cos(angle);
      const y = isle.y + r * Math.sin(angle);
      // In half hexagons, so that rounding never splits a corner shared by 2 or 3 isles.
      const key = `${Math.round((2 * x) / width)}:${Math.round((2 * y) / r)}`;
      const corner = corners.get(key) ?? { x, y, isles: [] };
      corner.isles.push(isle.id);
      corners.set(key, corner);
    }
  }
  const spots = [...corners.values()]
    .filter((c) => c.isles.length === 3)
    .sort((a, b) => (Math.abs(a.y - b.y) > 1 ? a.y - b.y : a.x - b.x))
    .map((c, i) => ({ ...c, id: `c${i}` }));
  const touches = (a: Point, b: Point, distance: number) =>
    Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - distance) < 1;
  const edges: Edge[] = spots.flatMap((a, i) =>
    spots
      .slice(i + 1)
      .filter((b) => touches(a, b, r))
      .map((b) => ({ id: `${a.id}~${b.id}`, a: a.id, b: b.id })),
  );
  const clouds: Cloud[] = spots.map((c) => {
    const own = edges.filter((e) => e.a === c.id || e.b === c.id);
    return {
      ...c,
      edges: own.map((e) => e.id),
      neighbours: own.map((e) => (e.a === c.id ? e.b : e.a)),
    };
  });
  const isles: Isle[] = centers.map((isle) => ({
    ...isle,
    clouds: clouds.filter((c) => c.isles.includes(isle.id)).map((c) => c.id),
    neighbours: centers.filter((o) => touches(isle, o, width)).map((o) => o.id),
  }));
  const isleById = new Map(isles.map((i) => [i.id, i]));
  const cloudById = new Map(clouds.map((c) => [c.id, c]));
  const edgeById = new Map(edges.map((e) => [e.id, e]));
  return {
    size,
    isles,
    clouds,
    edges,
    lairId: lair,
    hexRadius: r,
    isle: (id) => isleById.get(id),
    cloud: (id) => cloudById.get(id),
    edge: (id) => edgeById.get(id),
  };
}

const MAPS: Record<MapSize, GameMap> = { small: buildMap("small"), large: buildMap("large") };

export function mapOf(size: MapSize): GameMap {
  return MAPS[size];
}

/** Middle of a bridge. */
export function edgePoint(map: GameMap, edgeId: string): Point | null {
  const edge = map.edge(edgeId);
  const a = edge && map.cloud(edge.a);
  const b = edge && map.cloud(edge.b);
  return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null;
}
