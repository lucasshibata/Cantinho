import { nodeLabel } from "./board-map";
import { getEdge } from "./map";
import type { PublicView } from "./types";

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function isleName(nodeId: string, isles: PublicView["isles"]): string {
  return capital(nodeLabel(nodeId, isles));
}

export function edgeName(edgeId: string, isles: PublicView["isles"]): string {
  const edge = getEdge(edgeId);
  return edge ? `${isleName(edge.a, isles)} a ${nodeLabel(edge.b, isles)}` : edgeId;
}
