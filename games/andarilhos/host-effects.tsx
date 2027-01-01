import { ART } from "./art";
import type { SpaceKind } from "./config";
import { Picture } from "./look";

interface Effect {
  src: string;
  name: string;
  seconds: number;
  /** Height where the drawings start, in % of the scene. */
  top: number;
}

const steam: Effect = { src: ART.steam, name: "and-rise", seconds: 2.4, top: 48 };
const sparkles: Effect = { src: ART.sparkles, name: "and-twinkle", seconds: 1.4, top: 18 };
const coins: Effect = { src: ART.coins, name: "and-toss", seconds: 1.5, top: 50 };
const petals: Effect = { src: ART.petals, name: "and-fall", seconds: 2.4, top: 0 };

const EFFECTS: Readonly<Record<SpaceKind, Effect>> = {
  village: petals,
  inn: steam,
  market: sparkles,
  rice: coins,
  temple: petals,
  spring: steam,
  encounter: sparkles,
  bamboo: { ...petals, src: ART.leaves },
  mountain: sparkles,
  sea: sparkles,
};

/** Left (%), size (em) and delay (s) of each copy of the drawing. */
const COPIES = [
  { left: 8, size: 8, delay: 0 },
  { left: 40, size: 10, delay: 0.25 },
  { left: 70, size: 7, delay: 0.1 },
] as const;

/** A short burst over the scene of a stop, played once. */
export function StopEffect({ kind }: { kind: SpaceKind }) {
  const { src, name, seconds, top } = EFFECTS[kind];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {COPIES.map(({ left, size, delay }) => (
        <span key={left} className="absolute" style={{ left: `${left}%`, top: `${top}%`, animation: `${name} ${seconds}s ease-out ${delay}s both` }}>
          <Picture src={src} className="object-contain" style={{ width: `${size}em`, height: `${size}em` }} />
        </span>
      ))}
    </div>
  );
}
