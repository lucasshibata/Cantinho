import { FLOOR_SLOTS } from "./constants";
import { penaltyForAdding, placementPoints } from "./scoring";
import {
  BOARD_SIZE,
  COLORS,
  wallCol,
  type Board,
  type Color,
  type Move,
  type PickOption,
  type Source,
  type State,
  type Target,
  type TargetPreview,
} from "./types";

export const COLOR_NAME: Readonly<Record<Color, string>> = {
  black: "Obsidiana",
  white: "Cristal",
  red: "Rubi",
  blue: "Safira",
  yellow: "Âmbar",
};

/** What happens if `count` stones of `color` (plus the marker, maybe) go to `target`. */
export function targetPreview(
  board: Board,
  color: Color,
  count: number,
  takesMarker: boolean,
  target: Target,
): TargetPreview {
  const markerItems = takesMarker && board.floor.length < FLOOR_SLOTS ? 1 : 0;
  if (target === "floor") {
    return {
      target,
      valid: true,
      reason: null,
      placed: 0,
      toFloor: count,
      completes: false,
      wallPoints: null,
      floorPenalty: penaltyForAdding(board.floor.length, markerItems + count),
    };
  }
  const invalid = (reason: string): TargetPreview => ({
    target,
    valid: false,
    reason,
    placed: 0,
    toFloor: count,
    completes: false,
    wallPoints: null,
    floorPenalty: 0,
  });
  const line = board.lines[target];
  if (!line) return invalid("Fileira inexistente");
  const capacity = target + 1;
  if (line.color !== null && line.color !== color) return invalid("Essa fileira já tem outra cor");
  if (line.color === color && line.count >= capacity) return invalid("Essa fileira já está cheia");
  const col = wallCol(target, color);
  if (board.wall[target]?.[col]) return invalid(`Seu vitral já tem ${COLOR_NAME[color]} nessa linha`);
  const placed = Math.min(count, capacity - line.count);
  const toFloor = count - placed;
  const completes = line.count + placed === capacity;
  return {
    target,
    valid: true,
    reason: null,
    placed,
    toFloor,
    completes,
    wallPoints: completes ? placementPoints(board.wall, target, col) : null,
    floorPenalty: penaltyForAdding(board.floor.length, markerItems + toFloor),
  };
}

/** Every group (source, color) with stones, with the five lines and the floor evaluated for this board. */
export function pickOptions(state: State, playerId: string): PickOption[] {
  const board = state.boards[playerId];
  if (!board) return [];
  const sources: { source: Source; stones: readonly Color[] }[] = [
    ...state.factories.map((stones, i) => ({ source: i as Source, stones })),
    { source: "center", stones: state.center },
  ];
  const options: PickOption[] = [];
  for (const { source, stones } of sources) {
    for (const color of COLORS) {
      const count = stones.filter((c) => c === color).length;
      if (count === 0) continue;
      const takesMarker = source === "center" && state.markerInCenter;
      const targets: TargetPreview[] = [];
      for (let r = 0; r < BOARD_SIZE; r++) {
        targets.push(targetPreview(board, color, count, takesMarker, r));
      }
      targets.push(targetPreview(board, color, count, takesMarker, "floor"));
      options.push({ source, color, count, takesMarker, targets });
    }
  }
  return options;
}

export type MoveCheck =
  | { ok: true; option: PickOption; preview: TargetPreview }
  | { ok: false; error: string };

/** Rules check of a whole move (turn and phase are checked by the engine). */
export function validateMove(state: State, playerId: string, move: Move): MoveCheck {
  const option = pickOptions(state, playerId).find(
    (o) => o.source === move.source && o.color === move.color,
  );
  if (!option) {
    return {
      ok: false,
      error: move.source === "center" ? "O meio não tem essa cor" : "Esse forno não tem essa cor",
    };
  }
  const preview = option.targets.find((t) => t.target === move.target);
  if (!preview) return { ok: false, error: "Destino inválido" };
  if (!preview.valid) return { ok: false, error: preview.reason ?? "Destino inválido" };
  return { ok: true, option, preview };
}
