"use client";

import { cn } from "@party-games/ui";
import { useEffect, useState } from "react";
import { ART, GLOBE_FRAMES, allArtUrls } from "./art";
import { Ball } from "./look";
import { stageLabel, WIN_MODE_LABEL } from "./texts";
import type { HostView } from "./types";

/* Palco da TV: globo, calha, bolinha grande, suporte das anteriores, prêmio e enfeites. */

const GLOBE_FRAME_MS = 110;

/** Pré-carrega toda a arte do Bingo ao abrir a TV. */
export function useArtPreload(): void {
  useEffect(() => {
    for (const src of allArtUrls()) {
      const img = new Image();
      img.src = src;
    }
  }, []);
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Índice da pose do globo: parado = 0 (a); girando alterna entre 1 (b) e 2 (c). */
function useGlobeFrame(spinning: boolean): number {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!spinning || prefersReducedMotion()) {
      setFrame(0);
      return;
    }
    setFrame(1);
    const timer = window.setInterval(() => setFrame((f) => (f === 1 ? 2 : 1)), GLOBE_FRAME_MS);
    return () => window.clearInterval(timer);
  }, [spinning]);
  return frame;
}

/** Globo de madeira: troca de pose enquanto gira. */
export function Globe({ spinning }: { spinning: boolean }) {
  const frame = useGlobeFrame(spinning);
  return (
    <img
      src={GLOBE_FRAMES[frame]}
      alt=""
      draggable={false}
      className="aspect-[251/219] w-full select-none"
    />
  );
}

/**
 * Globo, calha e bolinha atual. Ao revelar (`count` muda), a bolinha desce pela calha e cai
 * grande, com o brilho atrás. As medidas usam `--u`, a unidade do palco (veja `CurrentBall`).
 */
export function BallStage({
  last,
  spinning,
  count,
}: {
  last: number | null;
  spinning: boolean;
  count: number;
}) {
  const ball = "calc(36 * var(--u))";
  return (
    <div className="flex w-[calc(80*var(--u))] flex-col items-center">
      <div className="relative w-full">
        <div className="w-[56%]">
          <Globe spinning={spinning} />
        </div>
        <img
          src={ART.chute}
          alt=""
          draggable={false}
          className="absolute right-0 bottom-0 aspect-[217/155] w-[46%] select-none"
        />
      </div>
      <div
        className="relative mt-[calc(-3*var(--u))] flex items-center justify-center"
        style={{ width: ball, height: ball }}
      >
        {last !== null && !spinning && (
          <img
            key={`flash-${count}`}
            src={ART.flash}
            alt=""
            draggable={false}
            className="bingo-flash absolute left-1/2 top-1/2 -z-10 aspect-square w-[190%] max-w-none -translate-x-1/2 -translate-y-1/2 select-none"
          />
        )}
        {spinning ? (
          <Ball n={null} size={ball} className="opacity-60" />
        ) : last === null ? (
          <Ball n={null} size={ball} className="opacity-50" />
        ) : (
          <Ball key={count} n={last} size={ball} className="bingo-chute" />
        )}
      </div>
    </div>
  );
}

/** Centro de cada buraco do suporte, em % da largura e da altura da imagem (236x78). */
const HOLE_X = [18, 35, 52, 68, 84];
const HOLE_Y = 31;

/** Suporte de madeira com as bolinhas anteriores encaixadas nos buracos (mais recente à esquerda). */
export function Rack({ balls }: { balls: readonly number[] }) {
  // `--rack`: a maior largura que cabe na caixa do pai (que precisa ter tamanho definido).
  const size = "calc(0.144 * var(--rack))";
  const half = "calc(-0.072 * var(--rack))";
  return (
    <div className="flex h-full w-full items-center justify-center [container-type:size]">
      <div className="relative aspect-[236/78] w-[var(--rack)] shrink-0 [--rack:min(100cqw,302cqh)]">
        <img
          src={ART.rack}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full select-none"
        />
        {balls.slice(0, HOLE_X.length).map((n, i) => (
          <div
            key={`${i}-${n}`}
            className="absolute"
            style={{
              left: `${HOLE_X[i]}%`,
              top: `${HOLE_Y}%`,
              width: size,
              height: size,
              marginLeft: half,
              marginTop: half,
            }}
          >
            <Ball n={n} size={size} className={cn("bingo-rack-ball", i > 0 && "opacity-90")} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** "1º prêmio · Qualquer linha · Prêmio: bolo de pote" com bolinhas do progresso. */
export function PrizeBanner({ view }: { view: HostView }) {
  const stages = view.settings.stages;
  const current = stages[view.stage];
  if (!current) return null;
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <div className="text-2xl font-black text-white">
        {stageLabel(view.stage)} · {WIN_MODE_LABEL[current.mode]}
        {current.prize ? (
          <>
            {" · "}
            <span className="text-amber-300">Prêmio: {current.prize}</span>
          </>
        ) : null}
      </div>
      {stages.length > 1 && (
        <div className="flex items-center gap-2" aria-label={`${view.stage + 1} de ${stages.length} prêmios`}>
          {stages.map((_, i) => (
            <span
              key={i}
              className={cn(
                "size-4 rounded-full ring-2 ring-white/60",
                i < view.stage ? "bg-emerald-400" : i === view.stage ? "bingo-pulse bg-amber-300" : "bg-ink-3",
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** Bandeirinhas repetidas na horizontal, como enfeite do topo. */
export function Flags({ className }: { className?: string }) {
  return <div aria-hidden className={cn("bingo-flags h-10 w-full shrink-0", className)} />;
}
