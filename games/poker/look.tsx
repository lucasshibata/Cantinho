import { Actor, cn } from "@party-games/ui";
import type { CSSProperties } from "react";
import { ART, mascotArt, type Pose } from "./art";

/** A decoration: nothing to read in it. */
export function Picture({ src, className, style }: { src: string; className?: string; style?: CSSProperties }) {
  return <img src={src} alt="" aria-hidden draggable={false} className={cn("pointer-events-none max-w-none select-none object-contain", className)} style={style} />;
}

/** The card club behind everything, right above `body::before`; darker on the phone, that is all text. */
export function Backdrop({ phone = false }: { phone?: boolean }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 bg-ink-2 bg-cover bg-center"
      style={{ zIndex: -1, backgroundImage: `url(${phone ? ART.phoneScenery : ART.scenery})` }}
    >
      <div className={cn("absolute inset-0", phone ? "bg-ink/65" : "bg-ink/20")} />
    </div>
  );
}

export function Mascot({ pose, className }: { pose: Pose; className?: string }) {
  return (
    <span key={pose} className={cn("block animate-pop-in", className)}>
      <Picture src={mascotArt(pose)} className="size-full" />
    </span>
  );
}

/** Background of a tutorial scene: the room, darkened, with the table over it when the scene happens there. */
export function TutorialRoom({ table = false }: { table?: boolean }) {
  return (
    <>
      <div aria-hidden className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${ART.scenery})` }}>
        <div className="absolute inset-0 bg-ink/65" />
      </div>
      {table && <Picture src={ART.table} className="absolute -left-[7%] -top-[7%] h-[114%] w-[114%] object-fill!" />}
    </>
  );
}

/** The mascot in a tutorial: `size` in cqw of the stage. */
export function TutorialMascot({ pose, x, y, size }: { pose: Pose; x: number; y: number; size: number }) {
  return (
    <Actor x={x} y={y}>
      <div style={{ width: `${size}cqw`, height: `${size}cqw` }}>
        <Mascot pose={pose} className="size-full" />
      </div>
    </Actor>
  );
}
