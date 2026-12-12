import { COLOR_LABEL } from "./stone-view";
import type { PickOption, TargetPreview } from "./types";

/** One-line pt-BR description of a previewed move. Only formats what the server already computed. */
export function describeMove(option: PickOption, preview: TargetPreview): string {
  const label = COLOR_LABEL[option.color];
  const parts: string[] = [];
  if (preview.target === "floor") {
    parts.push(`${option.count} ${label} no entulho`);
  } else {
    parts.push(`${preview.placed} ${label} na fileira ${preview.target + 1}`);
    if (preview.completes) {
      parts.push(`completa${preview.wallPoints !== null ? ` (+${preview.wallPoints})` : ""}`);
    }
    if (preview.toFloor > 0) parts.push(`${preview.toFloor} no entulho`);
  }
  if (option.takesMarker) parts.push("pega o marcador");
  if (preview.floorPenalty < 0) parts.push(`entulho ${preview.floorPenalty}`);
  return parts.join(" · ");
}

/** Group of stones of one color as shown in a hint ("4 Coral do monte 3"). */
export function describePick(option: PickOption): string {
  const where = option.source === "center" ? "do meio" : `do monte ${option.source + 1}`;
  return `${option.count} ${COLOR_LABEL[option.color]} ${where}`;
}
