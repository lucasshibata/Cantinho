import { pipSkin } from "@party-games/dice";
import { SKY } from "./look";

/**
 * Faces of the dice, 3D and still. Drawn by code until the art arrives; then use
 * `numberSkin((value) => `/ventania/dados/${value}.webp`, "<edge color>")` from the same package.
 */
export const DICE_SKIN = pipSkin({ fill: SKY.cream, ink: SKY.ink });
