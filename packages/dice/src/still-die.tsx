import type { DiceSkin } from "./skin";

/** A die lying on the table, as big as the text around it (1em) unless `className` says otherwise. */
export function StillDie({
  skin,
  face,
  slot,
  hidden = false,
  className = "",
}: {
  skin: DiceSkin;
  face: string | number;
  /** Place where a thrown die lands (`useDiceThrow`). */
  slot?: number;
  /** Keeps the room but shows nothing (its 3D die is flying). */
  hidden?: boolean;
  className?: string;
}) {
  const url = skin.faces.find((f) => f.id === String(face))?.url;
  return (
    <img
      src={url}
      alt={String(face)}
      draggable={false}
      decoding="sync"
      data-die-slot={slot}
      className={`inline-block h-[1em] w-[1em] max-w-none shrink-0 select-none ${className}`}
      style={{ visibility: hidden ? "hidden" : undefined }}
    />
  );
}
