import { randomInt } from "node:crypto";

/** Largest range `randomInt` accepts. */
const RANGE = 2 ** 48 - 1;

/** Drop-in for `Math.random` from the system's secure generator: shuffles cannot be predicted. */
export const secureRandom = (): number => randomInt(RANGE) / RANGE;
