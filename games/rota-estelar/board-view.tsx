import { cn } from "@party-games/ui";
import type { CSSProperties, ReactNode } from "react";
import { ART } from "./art";
import { GRID, PLANET, PORTAL, POSITIONS, isSafe, spotOf, type Position } from "./board";
import { BoardArt } from "./board-art";
import { RETURN_MS, STEP_MS } from "./constants";
import { ShipArt } from "./ship";
import type { MoveOption } from "./types";

export interface BoardSeat {
  position: Position;
  ships: readonly number[];
}

export interface Burst {
  key: string | number;
  src: string;
  /** Center, in squares. */
  x: number;
  y: number;
}

interface Props {
  seats: readonly BoardSeat[];
  /** The ship that is walking: drawn bigger, above the others, one square at a time. */
  moving?: { position: Position; ship: number } | null;
  /** Choices of the player on turn, numbered from 1. */
  moves?: readonly MoveOption[];
  movesOf?: Position;
  /** Burst where a ship just landed; a new `key` plays it again. */
  burst?: Burst | null;
  /** "Campo de força" is on. */
  field?: boolean;
  /** The phone of the player on turn: taps on a ship or on its destination. */
  onPick?: (ship: number) => void;
  className?: string;
}

/** Offset from the center of the square and scale, by how many colors share it. */
function slot(index: number, count: number): { dx: number; dy: number; scale: number } {
  if (count <= 1) return { dx: 0, dy: 0, scale: 1 };
  const dx = index % 2 === 0 ? -0.23 : 0.23;
  if (count === 2) return { dx, dy: 0, scale: 0.68 };
  return { dx, dy: index < 2 ? -0.23 : 0.23, scale: 0.58 };
}

interface Token {
  key: string;
  position: Position;
  ship: number;
  x: number;
  y: number;
  scale: number;
  walking: boolean;
  /** Ships of the same color here; 0 on the ones hidden below the first. */
  count: number;
  shield: boolean;
}

function layout(seats: readonly BoardSeat[], moving: Props["moving"], field: boolean): Token[] {
  const all = seats.flatMap(({ position, ships }) =>
    ships.map((progress, ship) => ({
      position,
      ship,
      progress,
      ...spotOf(position, progress, ship),
      walking: moving?.position === position && moving.ship === ship,
    })),
  );
  const still = all.filter((t) => !t.walking);
  return all.map((t) => {
    const base = { key: `${t.position}-${t.ship}`, position: t.position, ship: t.ship, walking: t.walking };
    if (t.walking) return { ...base, x: t.x, y: t.y, scale: 1.35, count: 1, shield: false };
    if (t.progress === PLANET) return { ...base, x: t.x, y: t.y, scale: 1.2, count: 1, shield: false };
    const here = still.filter((o) => o.x === t.x && o.y === t.y);
    const colors = POSITIONS.filter((p) => here.some((o) => o.position === p));
    const mine = here.filter((o) => o.position === t.position);
    const { dx, dy, scale } = slot(colors.indexOf(t.position), colors.length);
    const count = mine[0] === t ? mine.length : 0;
    return {
      ...base,
      x: t.x + dx,
      y: t.y + dy,
      scale: t.progress === PORTAL ? 0.85 : scale,
      count,
      shield: field && count >= 2 && !isSafe(t.position, t.progress),
    };
  });
}

/** Places a one-square box centered on (x, y), in squares. */
function at(x: number, y: number, scale = 1): CSSProperties {
  return {
    width: `${100 / GRID}%`,
    height: `${100 / GRID}%`,
    transform: `translate(${(x - 0.5) * 100}%, ${(y - 0.5) * 100}%) scale(${scale})`,
  };
}

function Badge({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <span
      style={style}
      className={cn(
        "absolute grid h-[3.4cqw] min-w-[3.4cqw] place-items-center rounded-full px-[0.5cqw] text-[3.4cqw] leading-none ring-[0.35cqw] ring-ink",
        className,
      )}
    >
      {children}
    </span>
  );
}

const CSS = `
@keyframes re-pulse { 50% { opacity: 0.45; } }
@keyframes re-burst {
  0% { opacity: 0; transform: scale(0.3); }
  25% { opacity: 1; transform: scale(1); }
  60% { opacity: 1; }
  100% { opacity: 0; transform: scale(1.25); }
}
.re-burst { animation: re-burst 0.9s ease-out both; }
.re-pulse { animation: re-pulse 0.9s ease-in-out infinite; }
`;

/** The whole board, as wide as its parent. Measures inside are in `cqw` of the board. */
export function Board({ seats, moving = null, moves = [], movesOf, burst = null, field = false, onPick, className }: Props) {
  const tokens = layout(seats, moving, field);
  const dimmed = POSITIONS.filter((p) => !seats.some((s) => s.position === p)).join("");
  const mover = seats.find((s) => s.position === movesOf);
  const choices = mover ? moves.map((move, i) => ({ ...move, number: i + 1, end: spotOf(mover.position, move.to, move.ship) })) : [];
  const box = "absolute left-0 top-0";
  return (
    <div className={cn("relative aspect-square w-full [container-type:inline-size]", className)} role="img" aria-label="Tabuleiro">
      <style>{CSS}</style>
      <BoardArt dimmed={dimmed} />
      {choices.map((c) => (
        <div key={`to-${c.number}`} className={box} style={at(c.end.x, c.end.y)}>
          <span
            className={cn(
              "re-pulse absolute inset-0 rounded-[1.2cqw] border-[0.8cqw]",
              c.captured.length > 0 ? "border-rose-500 bg-rose-500/40" : "border-pop-yellow bg-pop-yellow/40",
            )}
          />
        </div>
      ))}
      {tokens.map((t) => {
        const choice = t.position === movesOf ? choices.find((c) => c.ship === t.ship) : undefined;
        return (
          <div
            key={t.key}
            className={box}
            style={{
              ...at(t.x, t.y, t.scale),
              zIndex: t.walking ? 30 : choice ? 20 : 10,
              transition: `transform ${t.walking ? STEP_MS : RETURN_MS}ms ${t.walking ? "linear" : "ease-in-out"}`,
            }}
          >
            {t.shield && (
              <img src={ART.shield} alt="" className="absolute -left-[45%] -top-[45%] size-[190%] max-w-none" />
            )}
            {choice && <span className="re-pulse absolute -inset-[0.2cqw] rounded-full bg-pop-yellow" />}
            <span className="absolute inset-[4%]">
              <ShipArt position={t.position} />
            </span>
            {t.count >= 2 && (
              // As readable on a small ship as on a big one.
              <Badge className="-bottom-[0.8cqw] -right-[0.8cqw] origin-bottom-right bg-white text-ink" style={{ transform: `scale(${0.85 / t.scale})` }}>
                {t.count}
              </Badge>
            )}
          </div>
        );
      })}
      {burst && (
        <div key={`burst-${burst.key}`} className={cn(box, "pointer-events-none")} style={{ ...at(burst.x, burst.y, 3), zIndex: 35 }}>
          <img src={burst.src} alt="" className="re-burst size-full object-contain" />
        </div>
      )}
      {/* Numbers above every ship: on the ship and, the same, where it goes. */}
      {choices.map((c) => {
        const token = tokens.find((t) => t.position === movesOf && t.ship === c.ship);
        return [token, c.end].map(
          (spot, i) =>
            spot && (
              <div key={`${c.number}-${i}`} className={cn(box, "pointer-events-none")} style={{ ...at(spot.x, spot.y), zIndex: 40 }}>
                <Badge className="-left-[1cqw] -top-[1cqw] bg-pop-yellow text-ink">{c.number}</Badge>
              </div>
            ),
        );
      })}
      {onPick &&
        choices.map((c) => {
          const token = tokens.find((t) => t.position === movesOf && t.ship === c.ship);
          return [c.end, token].map(
            (spot, i) =>
              spot && (
                <button
                  key={`${c.number}-${i}`}
                  type="button"
                  aria-label={`Mover a nave ${c.number}`}
                  onClick={() => onPick(c.ship)}
                  className={cn(box, "touch-manipulation")}
                  style={{ ...at(spot.x, spot.y, 1.5), zIndex: 50 + i }}
                />
              ),
          );
        })}
    </div>
  );
}
