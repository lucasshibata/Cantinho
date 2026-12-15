import { characterFor } from "./catalog";

export interface CharacterPortraitProps {
  /** Avatar id (emoji) from the protocol. */
  avatar: string;
  className?: string;
  /** Accessible label. Omit for decorative portraits (name shown next to it). */
  label?: string;
}

/** Folder (served by the web app) with one image per character: `<kind>.webp`. */
export const PORTRAIT_DIR = "/avatars";

/** Character illustration for an avatar (static image, no WebGL). */
export function CharacterPortrait({ avatar, className, label }: CharacterPortraitProps) {
  return (
    <img
      src={`${PORTRAIT_DIR}/${characterFor(avatar).kind}.webp`}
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
