"use client";

import { useEffect, useState } from "react";
import { characterFor } from "./catalog";

/** Portraits already rendered in this page, so remounts show them without a flash. */
const ready = new Map<string, string>();

export interface CharacterPortraitProps {
  /** Avatar id (emoji) from the protocol. */
  avatar: string;
  /** Outfit color (the player's color). */
  color: string;
  className?: string;
  /** Accessible label. Omit for decorative portraits (name shown next to it). */
  label?: string;
}

/**
 * 3D character portrait as an image. Shows the emoji until three.js (loaded lazily)
 * has rendered it, and keeps the emoji when WebGL is unavailable.
 */
export function CharacterPortrait({ avatar, color, className, label }: CharacterPortraitProps) {
  const key = `${avatar}|${color}`;
  const [rendered, setRendered] = useState<{ key: string; src: string } | null>(() => {
    const src = ready.get(key);
    return src ? { key, src } : null;
  });

  useEffect(() => {
    if (ready.has(key)) return;
    let alive = true;
    import("./three/portrait")
      .then(({ renderPortrait }) => renderPortrait(avatar, color))
      .then(
        (src) => {
          ready.set(key, src);
          if (alive) setRendered({ key, src });
        },
        () => undefined,
      );
    return () => {
      alive = false;
    };
  }, [avatar, color, key]);

  const src = rendered?.key === key ? rendered.src : ready.get(key);
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true as const };

  if (!src) {
    return (
      <span className={className} {...a11y}>
        {avatar}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={label ?? ""}
      aria-hidden={label ? undefined : true}
      className={className}
      draggable={false}
    />
  );
}

/** pt-BR name of the character behind an avatar. */
export function characterName(avatar: string): string {
  return characterFor(avatar).name;
}
