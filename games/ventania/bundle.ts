import { RESOURCES, type Bundle, type Resource } from "./types";

/** Pure helpers over resource bundles. None of them mutates its arguments. */
export function bundle(partial: Partial<Bundle> = {}): Bundle {
  return { cloth: 0, copper: 0, seeds: 0, glass: 0, amber: 0, ...partial };
}
export function total(b: Bundle): number {
  return RESOURCES.reduce((sum, r) => sum + b[r], 0);
}
export function add(a: Bundle, b: Bundle): Bundle {
  return map((r) => a[r] + b[r]);
}
export function subtract(a: Bundle, b: Bundle): Bundle {
  return map((r) => a[r] - b[r]);
}
export function covers(have: Bundle, cost: Bundle): boolean {
  return RESOURCES.every((r) => have[r] >= cost[r]);
}
/** What is missing from `have` to pay `cost`. */
export function missing(have: Bundle, cost: Bundle): Bundle {
  return map((r) => Math.max(0, cost[r] - have[r]));
}
function map(value: (r: Resource) => number): Bundle {
  return {
    cloth: value("cloth"),
    copper: value("copper"),
    seeds: value("seeds"),
    glass: value("glass"),
    amber: value("amber"),
  };
}
