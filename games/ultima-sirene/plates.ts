import type { CSSProperties } from "react";
import { plateArt, type PlateId } from "./art";

/*
 * The painted metal of the buttons and panels, stretched as a `border-image`: the bolts of the corners
 * keep their size, whatever the size of the box. The art gives the outline: no `bg-`, `ring-` or
 * `rounded-` on the same element.
 */

/** A phone; on the TV, that measures in rem, the caller gives its own. */
const CORNER = "12px";

const image = (id: PlateId, slice: string, width: string): CSSProperties => ({
  border: "1px solid transparent",
  borderImage: `url("${plateArt(id)}") ${slice} fill / ${width} stretch`,
});

/** `corner`: the height of a corner; in the long buttons it is twice as wide. */
export function plate(id: PlateId, corner: string = CORNER): CSSProperties {
  // Sizes of the pictures: 300 x 300 and 450 x 150 (`tools/cut-art.mjs`).
  if (id.startsWith("square") || id.startsWith("panel")) return image(id, "56", corner);
  return image(id, "45 90", `${corner} calc(${corner} * 2)`);
}

/** Of the 150 of height of the picture: the ends of a closed list, the right one with the socket of its arrow. */
const MENU = { left: 45, right: 125, socket: { right: 74, top: 73, size: 62 } } as const;

/** A drop-down list of a fixed height, so that the socket stays square; `arrow` places what goes in it. */
export function menuPlate(open: boolean, height: string): { box: CSSProperties; arrow: CSSProperties } {
  const part = (size: number) => `calc(${height} * ${size / 150})`;
  const { left, right, socket } = MENU;
  return {
    box: {
      ...image(open ? "menu-open" : "menu", `0 ${right} 0 ${left}`, `0 ${part(right)} 0 ${part(left)}`),
      height,
      paddingRight: part(right),
    },
    arrow: {
      position: "absolute",
      right: part(socket.right),
      top: part(socket.top),
      width: part(socket.size),
      height: part(socket.size),
      transform: "translate(50%, -50%)",
    },
  };
}
