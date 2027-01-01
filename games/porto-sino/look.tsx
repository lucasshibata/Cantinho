import { Icon, cn, type IconName } from "@party-games/ui";
import type { CSSProperties } from "react";
import { CHARACTER_NAME } from "./text";
import type { ActionKind, Character } from "./types";

/*
 * Provisional look (flat colors and icons), the same on the TV, the phones and the tutorial. The
 * art comes later: fill `CHARACTER_ART` and every card changes.
 */

/** Picture of each character (`/porto-sino/<name>.webp`, 2:3), when there is one. */
export const CHARACTER_ART: Readonly<Partial<Record<Character, string>>> = {};

/** `ink` reads well on `fill`. Each character also has its own icon: nobody depends on color alone. */
export const CHARACTER_THEME: Readonly<Record<Character, { fill: string; ink: string; icon: IconName }>> = {
  treasurer: { fill: "#f2b632", ink: "#0b0618", icon: "chest" },
  shadow: { fill: "#4b3f8f", ink: "#ffffff", icon: "sword" },
  smuggler: { fill: "#1f8a70", ink: "#ffffff", icon: "backpack" },
  spy: { fill: "#c2417c", ink: "#ffffff", icon: "eye" },
  guardian: { fill: "#2f78c4", ink: "#ffffff", icon: "armor" },
};

export const ACTION_ICON: Readonly<Record<ActionKind, IconName>> = {
  odd_job: "hand",
  aid: "handshake",
  coup: "zap",
  tax: CHARACTER_THEME.treasurer.icon,
  strike: CHARACTER_THEME.shadow.icon,
  steal: CHARACTER_THEME.smuggler.icon,
  swap: CHARACTER_THEME.spy.icon,
};

/** Flat backdrop of the harbor at night. */
export const HARBOR = { night: "#0d2236", water: "#123a55", wood: "#5b3a24", rope: "#d9b779" } as const;

/**
 * An influence, 2:3. `character` null = face down. Everything inside is relative to `width` (any CSS
 * length), so it works on the TV, on the phone and inside the tutorial.
 */
export function InfluenceCard({
  character,
  width,
  lost = false,
  className,
  style,
}: {
  character: Character | null;
  width: string;
  /** Lost influence: face up, dimmed and crossed. */
  lost?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const box: CSSProperties = { width, aspectRatio: "2 / 3", containerType: "inline-size", ...style };
  if (!character) {
    return (
      <span role="img" aria-label="Carta virada" className={cn("relative block shrink-0", className)} style={box}>
        <span
          className="absolute inset-0 grid place-items-center"
          style={{ background: HARBOR.water, color: HARBOR.rope, border: `5cqw solid ${HARBOR.rope}`, borderRadius: "9cqw" }}
        >
          <Icon name="flag" className="text-[46cqw]" />
        </span>
      </span>
    );
  }
  const theme = CHARACTER_THEME[character];
  const art = CHARACTER_ART[character];
  const name = CHARACTER_NAME[character];
  return (
    <span
      role="img"
      aria-label={lost ? `${name}, perdida` : name}
      className={cn("relative block shrink-0", className)}
      style={box}
    >
      <span
        className="absolute inset-0 flex flex-col items-center justify-between overflow-hidden"
        style={{
          background: theme.fill,
          color: theme.ink,
          border: "5cqw solid #fff6e0",
          borderRadius: "9cqw",
          filter: lost ? "grayscale(0.75) brightness(0.6)" : undefined,
        }}
      >
        {art ? (
          <img src={art} alt="" className="min-h-0 w-full flex-1 object-cover" />
        ) : (
          <span className="grid min-h-0 flex-1 place-items-center">
            <Icon name={theme.icon} className="text-[52cqw]" />
          </span>
        )}
        <span className="w-full bg-[#fff6e0] py-[2cqw] text-center leading-none text-ink" style={{ fontSize: name.length > 10 ? "12cqw" : "19cqw" }}>
          {name}
        </span>
      </span>
      {lost && (
        <span className="absolute inset-0 grid place-items-center text-[70cqw] text-rose-500">
          <Icon name="close" />
        </span>
      )}
    </span>
  );
}

/** Icon and name of a character on its color. Sized by the font size around it. */
export function CharacterTag({ character, className }: { character: Character; className?: string }) {
  const theme = CHARACTER_THEME[character];
  return (
    <span
      className={cn("inline-flex items-center gap-[0.35em] whitespace-nowrap rounded-[0.5em] px-[0.5em] py-[0.15em] leading-tight", className)}
      style={{ background: theme.fill, color: theme.ink }}
    >
      <Icon name={theme.icon} />
      {CHARACTER_NAME[character]}
    </span>
  );
}
