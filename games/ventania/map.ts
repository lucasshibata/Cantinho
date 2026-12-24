/**
 * The map of Ventania as a graph: 24 isles in 3 rings x 8 sectors, plus the Grande Bazar in the
 * middle. 48 edges: 24 along the rings, 16 between rings, 8 to the Bazar. Pure and fixed; what is
 * drawn per match is only which resource each isle has (`State.isles`).
 */
export type Sector = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
/** Clockwise from the top (north). */
export const SECTORS: readonly Sector[] = [0, 1, 2, 3, 4, 5, 6, 7];
/** 0 = inner ring (linked to the Bazar), 2 = outer ring. */
export type Ring = 0 | 1 | 2;
export const RINGS: readonly Ring[] = [0, 1, 2];

export const BAZAAR = "bazaar";

export interface Isle {
  /** `i<ring>-<sector>`. */
  id: string;
  ring: Ring;
  sector: Sector;
}

export interface Edge {
  /** `<nodeA>~<nodeB>` (order fixed by the construction below). */
  id: string;
  a: string;
  b: string;
}

export function isleId(ring: Ring, sector: Sector): string {
  return `i${ring}-${sector}`;
}

export const ISLES: readonly Isle[] = RINGS.flatMap((ring) =>
  SECTORS.map((sector) => ({ id: isleId(ring, sector), ring, sector })),
);

function edge(a: string, b: string): Edge {
  return { id: `${a}~${b}`, a, b };
}

export const EDGES: readonly Edge[] = [
  ...SECTORS.map((s) => edge(BAZAAR, isleId(0, s))),
  ...RINGS.flatMap((ring) =>
    SECTORS.map((s) => edge(isleId(ring, s), isleId(ring, ((s + 1) % 8) as Sector))),
  ),
  ...SECTORS.flatMap((s) => [edge(isleId(0, s), isleId(1, s)), edge(isleId(1, s), isleId(2, s))]),
];

const isleById = new Map(ISLES.map((i) => [i.id, i]));
const edgeById = new Map(EDGES.map((e) => [e.id, e]));
const edgesByNode = new Map<string, Edge[]>();
for (const e of EDGES) {
  for (const node of [e.a, e.b]) edgesByNode.set(node, [...(edgesByNode.get(node) ?? []), e]);
}

/** Undefined for the Bazar and unknown ids. */
export function getIsle(id: string): Isle | undefined {
  return isleById.get(id);
}
export function getEdge(id: string): Edge | undefined {
  return edgeById.get(id);
}
export function edgesOf(nodeId: string): readonly Edge[] {
  return edgesByNode.get(nodeId) ?? [];
}

/* ---- Geometry, for drawing only: a 1000 x 1000 canvas centered on (0, 0), north up. ---- */

export const MAP_HALF = 500;
export const RING_RADIUS: readonly [number, number, number] = [172, 304, 436];
export const ISLE_RADIUS = 52;
export const BAZAAR_RADIUS = 66;

export interface Point {
  x: number;
  y: number;
}

/** Point at `radius` in the direction of `sector` (fractions allowed). */
export function polar(radius: number, sector: number): Point {
  const angle = ((sector * 45 - 90) * Math.PI) / 180;
  return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
}

export function nodePoint(nodeId: string): Point {
  const isle = isleById.get(nodeId);
  return isle ? polar(RING_RADIUS[isle.ring], isle.sector) : { x: 0, y: 0 };
}
