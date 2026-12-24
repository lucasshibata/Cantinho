import { cn } from "@party-games/ui";
import { OPTION_LETTERS } from "./constants";
import type { OptionIndex } from "./types";

/*
 * Identidade das opções: letra, forma e cor são da posição (A a D). Cores chapadas.
 * `text` é a cor do texto sobre o fundo da opção.
 */
export const OPTION_LOOK = [
  { shape: "hexagon", fill: "#2dd4bf", text: "#0b0618" },
  { shape: "star", fill: "#fb923c", text: "#0b0618" },
  { shape: "moon", fill: "#6d28d9", text: "#ffffff" },
  { shape: "drop", fill: "#fde68a", text: "#0b0618" },
] as const;

export const OPTION_INDEXES: readonly OptionIndex[] = [0, 1, 2, 3];

const SHAPE_PATHS: Record<(typeof OPTION_LOOK)[number]["shape"], string> = {
  hexagon: "M50 3 91 26.5v47L50 97 9 73.5v-47Z",
  star: "M50 3 62.5 34 96 36.5 70.5 58 78.5 91 50 73 21.5 91 29.5 58 4 36.5 37.5 34Z",
  moon: "M62 4C36 4 10 25 10 50s26 46 52 46c11 0 21-4 29-10-20 1-32-16-32-36s12-37 32-36C83 8 73 4 62 4Z",
  drop: "M50 3C50 3 15 45 15 64a35 33 0 0 0 70 0C85 45 50 3 50 3Z",
};

/** Forma da opção com a letra dentro. `inverted`: forma na cor da opção, sobre fundo escuro. */
export function OptionShape({
  option,
  inverted = false,
  className,
}: {
  option: OptionIndex;
  inverted?: boolean;
  className?: string;
}) {
  const look = OPTION_LOOK[option];
  const fill = inverted ? look.fill : look.text;
  const letter = inverted ? look.text : look.fill;
  // Na lua o miolo cheio fica à esquerda; na estrela e na gota, um pouco abaixo.
  const x = look.shape === "moon" ? 34 : 50;
  const y = look.shape === "drop" ? 64 : look.shape === "star" ? 55 : 51;
  return (
    <svg viewBox="0 0 100 100" className={cn("shrink-0", className)} aria-hidden="true">
      <path d={SHAPE_PATHS[look.shape]} fill={fill} />
      <text
        x={x}
        y={y}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={40}
        fontWeight={900}
        fill={letter}
      >
        {OPTION_LETTERS[option]}
      </text>
    </svg>
  );
}

export const SURFACE = "rounded-3xl bg-ink-2/85 ring-2 ring-white/30";
