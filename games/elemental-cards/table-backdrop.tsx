import type { ReactNode } from "react";
import { cn } from "@party-games/ui";

/** Stone table with the elements on its border. The upright one is the same art, turned. */
const TABLE_ART = {
  wide: "/elemental-cards/fundo.webp",
  tall: "/elemental-cards/fundo_celular.webp",
} as const;

/** Covers the site background on the phones, with a film: their header sits on the lava. */
export function TableBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-[1]">
      <picture>
        <source media="(orientation: portrait)" srcSet={TABLE_ART.tall} />
        <img src={TABLE_ART.wide} alt="" className="h-full w-full object-cover" />
      </picture>
      <div className="absolute inset-0 bg-ink/25" />
    </div>
  );
}

/**
 * The table around the battle on the TV; the site background stays visible around it.
 * `children` get the calm middle of the art; `title` sits on the top border.
 */
export function Arena({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="relative h-[44rem] w-[68rem] shrink-0">
      <img
        src={TABLE_ART.wide}
        alt=""
        draggable={false}
        className="absolute inset-0 size-full rounded-[1.5rem] shadow-[0_0.6rem_0_0_rgba(11,6,24,0.6)]"
      />
      <div className="absolute inset-x-0 top-[2.2rem] flex justify-center">
        <div className="rounded-full bg-ink-2/90 px-6 py-2 text-2xl font-black uppercase tracking-widest text-white">
          {title}
        </div>
      </div>
      <div className="absolute inset-x-[14%] bottom-[13%] top-[15%] flex flex-col items-center justify-center gap-[1.5rem]">
        {children}
      </div>
    </div>
  );
}

/** The table inside a tutorial screen (the stage or a `Phone`). */
export function TutorialTable({ tall = false }: { tall?: boolean }) {
  return (
    <div aria-hidden className="absolute inset-0">
      <img
        src={tall ? TABLE_ART.tall : TABLE_ART.wide}
        alt=""
        draggable={false}
        className={cn("size-full object-cover", tall && "object-top")}
      />
      <div className="absolute inset-0 bg-ink/25" />
    </div>
  );
}
