import { cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { gemArt } from "./art";
import { isWild } from "./deck";
import { COLOR_THEME } from "./theme";
import { COLORS, type Card, type Input, type PlayerView } from "./types";

const TONES = {
  play: "bg-emerald-600 text-white",
  draw: "bg-violet-600 text-white",
  pass: "bg-slate-600 text-white",
  last: "bg-pop-yellow text-ink",
  caught: "bg-rose-600 text-white",
} as const;

function Action({
  tone,
  hint,
  disabled = false,
  onClick,
  children,
}: {
  tone: keyof typeof TONES;
  hint?: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "min-h-14 min-w-0 flex-1 touch-manipulation select-none rounded-2xl px-1 py-1 text-2xl font-black landscape:min-h-12 landscape:px-0.5 landscape:text-[clamp(1rem,2.7vw,1.5rem)] leading-none active:translate-y-0.5 disabled:opacity-35",
        TONES[tone],
      )}
    >
      {children}
      {hint && <span className="mt-0.5 block text-base leading-none whitespace-nowrap landscape:text-[clamp(0.7rem,1.8vw,1rem)]">{hint}</span>}
    </button>
  );
}

function drawLabel(view: PlayerView): { label: string; hint?: string } {
  if (view.pending) return { label: `Comprar ${view.pending.count}`, hint: "e perder a vez" };
  return view.options.drawUntil ? { label: "Comprar", hint: "até uma servir" } : { label: "Comprar 1" };
}

/**
 * Bottom buttons. "Comprar" and "Passar" are always both there (one of them off): a double tap on
 * "Comprar" must not land on a "Passar" that has just appeared under the finger.
 */
export function Actions({
  view,
  selected,
  extraIds,
  sendInput,
}: {
  view: PlayerView;
  selected: Card | null;
  /** Mass discard: what goes down with `selected`. */
  extraIds: readonly string[];
  sendInput: (input: Input) => void;
}) {
  const needsColor = selected !== null && isWild(selected) && view.hand.length > 1;
  const draw = drawLabel(view);
  const pass = (
    <Action tone="pass" disabled={!view.canPass} onClick={() => sendInput({ type: "pass" })}>
      Passar
    </Action>
  );
  return (
    // Lying down everything shares one row; choosing a color takes the row above.
    <div className={cn("flex shrink-0 flex-col gap-2", !needsColor && "landscape:flex-row")}>
      {selected && needsColor ? (
        <>
          <div className="flex gap-2">
            {COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Jogar e escolher ${COLOR_THEME[color].name}`}
                onClick={() => sendInput({ type: "play", cardId: selected.id, color })}
                className="flex min-h-14 min-w-0 flex-1 touch-manipulation flex-col landscape:min-h-12 landscape:flex-row landscape:gap-1 items-center justify-center rounded-2xl text-base font-black leading-tight ring-2 ring-white/60"
                style={{ background: COLOR_THEME[color].fill, color: COLOR_THEME[color].ink }}
              >
                <img src={gemArt(color)} alt="" className="size-7 shrink-0 object-contain" />
                {COLOR_THEME[color].name}
              </button>
            ))}
          </div>
          {view.canPass && <div className="flex">{pass}</div>}
        </>
      ) : (
        <div className="flex min-w-0 flex-1 gap-2">
          {selected ? (
            <Action tone="play" onClick={() => sendInput({ type: "play", cardId: selected.id, ...(extraIds.length > 0 ? { extraIds: [...extraIds] } : {}) })}>
              {extraIds.length > 0 ? `Jogar ${extraIds.length + 1}` : "Jogar"}
            </Action>
          ) : (
            <Action
              tone="draw"
              disabled={!view.canDraw}
              onClick={() => sendInput({ type: "draw" })}
              {...(draw.hint ? { hint: draw.hint } : {})}
            >
              {draw.label}
            </Action>
          )}
          {pass}
        </div>
      )}
      <div className="flex min-w-0 flex-1 gap-2">
        <Action tone="last" hint="falta 1 carta" disabled={!view.canCall} onClick={() => sendInput({ type: "call" })}>
          Last!
        </Action>
        <Action tone="caught" disabled={!view.canDenounce} onClick={() => sendInput({ type: "denounce" })}>
          Esqueceu!
        </Action>
      </div>
    </div>
  );
}
