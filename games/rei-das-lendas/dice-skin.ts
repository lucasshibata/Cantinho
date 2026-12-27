import type { DiceSkin } from "@party-games/dice";
import { DIE_FACE_URL } from "./art";
import type { Face } from "./types";

export const NUMBER_COLOR = "#5a3814";

const face = (id: Face) => ({
  id,
  url: DIE_FACE_URL[id],
  // The number faces share the plain art and the number is written over it.
  text: id === "1" || id === "2" || id === "3" ? id : undefined,
});

/** Same art as `DieView`, on the sides of the 3D die. */
export const DICE_SKIN: DiceSkin = {
  faces: [face("1"), face("smash"), face("2"), face("heart"), face("3"), face("energy")],
  edge: "#b87a35",
  textColor: NUMBER_COLOR,
};
