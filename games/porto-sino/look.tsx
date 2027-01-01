import { Actor, cn } from "@party-games/ui";
import type { ButtonHTMLAttributes, CSSProperties } from "react";
import { ACTION_ART, ART, cardFrontArt, emblemArt, frame, isLight, mascotArt, portraitArt, type FrameId, type Pose } from "./art";
import { CHARACTER_NAME } from "./text";
import type { ActionKind, Character } from "./types";

/* Pieces of the look shared by the TV, the phones and the tutorial. */

/** `ink` reads well on `fill`. Each character also has its own emblem: nobody depends on color alone. */
export const CHARACTER_THEME: Readonly<Record<Character, { fill: string; ink: string; frame: FrameId }>> = {
  treasurer: { fill: "#f2b632", ink: "#0b0618", frame: "yellow" },
  shadow: { fill: "#4b3f8f", ink: "#ffffff", frame: "purple" },
  smuggler: { fill: "#1f8a70", ink: "#ffffff", frame: "teal" },
  spy: { fill: "#c2417c", ink: "#ffffff", frame: "raspberry" },
  guardian: { fill: "#2f78c4", ink: "#ffffff", frame: "blue" },
};

/** A decoration: nothing to read in it. */
export function Picture({ src, className, style }: { src: string; className?: string; style?: CSSProperties }) {
  return <img src={src} alt="" aria-hidden draggable={false} className={cn("pointer-events-none max-w-none select-none object-contain", className)} style={style} />;
}

/** A picture in a line of text, sized by the font. With `label`, it is read aloud. */
export function Glyph({ src, label, className }: { src: string; label?: string; className?: string }) {
  return (
    <img
      src={src}
      alt={label ?? ""}
      draggable={false}
      className={cn("pointer-events-none inline-block size-[1.15em] max-w-none select-none object-contain align-[-0.22em]", className)}
    />
  );
}

/** The same on a cream tile: the emblems have the color of the buttons they go on. */
export function GlyphTile({ src, className }: { src: string; className?: string }) {
  return (
    <span className={cn("inline-grid size-[1.4em] shrink-0 place-items-center rounded-[0.25em] bg-[#fff6e0] align-[-0.35em]", className)}>
      <Picture src={src} className="size-[1.2em]" />
    </span>
  );
}

export const ActionGlyph = ({ kind, className }: { kind: ActionKind; className?: string }) => (
  <GlyphTile src={ACTION_ART[kind]} className={className} />
);

/** The harbor behind everything, right above `body::before`; darker on the phone, that is all text. */
export function Backdrop({ phone = false }: { phone?: boolean }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 bg-[#0d2236] bg-cover bg-center"
      style={{ zIndex: -1, backgroundImage: `url(${phone ? ART.phoneScenery : ART.scenery})` }}
    >
      <div className={cn("absolute inset-0", phone ? "bg-ink/65" : "bg-ink/35")} />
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

/** Button of the phone. Gray when it cannot be tapped. */
export function ArtButton({
  look = "orange",
  className,
  disabled,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "style" | "type"> & { look?: FrameId }) {
  const shown = disabled ? "off" : look;
  return (
    <button
      type="button"
      disabled={disabled}
      className={cn(
        "min-h-14 w-full shrink-0 select-none px-4 py-2 text-2xl leading-tight transition-transform active:translate-y-0.5",
        "focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
        isLight(shown) ? "text-ink" : "text-white",
        className,
      )}
      style={frame(shown, "16px")}
      {...props}
    />
  );
}

/** Size of the pictures of the cards, whose window and name strip are placed in % of it. */
const CARD = { w: 260, h: 358 } as const;
export const CARD_RATIO = CARD.h / CARD.w;
const FILL = "absolute inset-0 size-full";

/**
 * An influence. `character` null = face down. Everything inside is relative to `width` (any CSS
 * length), so it works on the TV, on the phone and inside the tutorial.
 */
export function InfluenceCard({
  character,
  width,
  lost = false,
  selected = false,
  className,
  style,
}: {
  character: Character | null;
  width: string;
  /** Lost influence: face up, dimmed and crossed. */
  lost?: boolean;
  /** Golden rope around it. */
  selected?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const name = character ? CHARACTER_NAME[character] : "Carta virada";
  return (
    <span
      role="img"
      aria-label={lost ? `${name}, perdida` : name}
      className={cn("relative block shrink-0", className)}
      style={{ width, aspectRatio: `${CARD.w} / ${CARD.h}`, containerType: "inline-size", ...style }}
    >
      {character ? (
        <span className="absolute inset-0" style={{ filter: lost ? "grayscale(0.4) brightness(0.75)" : undefined }}>
          <Picture src={cardFrontArt(character)} className={FILL} />
          <span className="absolute overflow-hidden rounded-[3cqw]" style={{ left: "10.4%", right: "11%", top: "7.5%", bottom: "25.4%" }}>
            <Picture src={portraitArt(character)} className="absolute bottom-0 left-0 w-full" />
          </span>
          <span
            className="absolute grid place-items-center whitespace-nowrap leading-none text-ink"
            style={{ left: "10%", right: "10.5%", top: "77.5%", bottom: "8.5%", fontSize: name.length > 10 ? "11cqw" : name.length > 8 ? "14cqw" : "17cqw" }}
          >
            {name}
          </span>
        </span>
      ) : (
        <Picture src={ART.cardBack} className={FILL} />
      )}
      {lost && <Picture src={ART.lost} className="absolute bottom-[24%] right-[3%] w-[54%]" />}
      {selected && <Picture src={ART.selection} className={cn(FILL, "scale-[1.06]")} />}
    </span>
  );
}

/** Emblem and name of a character on its color. Sized by the font size around it. */
export function CharacterTag({ character, className }: { character: Character; className?: string }) {
  const theme = CHARACTER_THEME[character];
  return (
    <span
      className={cn("inline-flex items-center gap-[0.35em] whitespace-nowrap rounded-[0.5em] px-[0.4em] py-[0.15em] leading-tight", className)}
      style={{ background: theme.fill, color: theme.ink }}
    >
      <GlyphTile src={emblemArt(character)} />
      {CHARACTER_NAME[character]}
    </span>
  );
}

/** Background of a tutorial scene: the harbor, darkened. */
export function TutorialHarbor() {
  return (
    <div aria-hidden className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${ART.scenery})` }}>
      <div className="absolute inset-0 bg-ink/65" />
    </div>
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
