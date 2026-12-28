import { ART } from "./art";

/** Outer space over the forest photo, right above `body::before`. */
export function Space() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 bg-ink bg-cover bg-center"
      style={{ zIndex: -1, backgroundImage: `url(${ART.space})` }}
    />
  );
}
