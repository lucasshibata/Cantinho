import { cn } from "@party-games/ui";
import type { Color } from "./types";

/**
 * Look of the four colors. Each one also has a shape, always drawn next to it, so nobody depends
 * on the color alone. `ink` is the text color that reads well on `fill`.
 */
export const COLOR_THEME: Readonly<
  Record<Color, { name: string; shapeName: string; fill: string; ink: string; path: string }>
> = {
  coral: {
    name: "Coral",
    shapeName: "círculo",
    fill: "#e8483f",
    ink: "#ffffff",
    path: "M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20z",
  },
  amber: {
    name: "Âmbar",
    shapeName: "triângulo",
    fill: "#ffb703",
    ink: "#0b0618",
    path: "M12 2 23 21H1z",
  },
  teal: {
    name: "Turquesa",
    shapeName: "losango",
    fill: "#0f9d94",
    ink: "#ffffff",
    path: "M12 1 21 12 12 23 3 12z",
  },
  violet: {
    name: "Violeta",
    shapeName: "estrela",
    fill: "#7c3aed",
    ink: "#ffffff",
    path: "m12 1 3.3 7.1 7.7.9-5.7 5.3 1.5 7.7L12 18.2 5.2 22l1.5-7.7L1 9l7.7-.9z",
  },
};

/** The shape of a color. Inherits the text color unless `filled` paints it with its own. */
export function ColorShape({
  color,
  filled = false,
  className,
}: {
  color: Color;
  filled?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cn("inline-block h-[1em] w-[1em] shrink-0 align-[-0.125em]", className)}
    >
      <path d={COLOR_THEME[color].path} fill={filled ? COLOR_THEME[color].fill : "currentColor"} />
    </svg>
  );
}
