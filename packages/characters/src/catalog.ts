import { AVATARS, type Avatar } from "@party-games/protocol";

/**
 * Every avatar (emoji id in the protocol) has an illustrated character. The emoji stays the
 * wire format; the image in `apps/web/public/avatars` is how players are drawn.
 */
export type CharacterKind =
  | "dog"
  | "cat"
  | "fox"
  | "panda"
  | "frog"
  | "monkey"
  | "lion"
  | "tiger"
  | "koala"
  | "pig"
  | "octopus"
  | "unicorn"
  | "penguin"
  | "turtle"
  | "dino"
  | "bee";

export interface CharacterInfo {
  kind: CharacterKind;
  /** pt-BR display name, used as accessible label. */
  name: string;
}

export const CHARACTERS: Readonly<Record<Avatar, CharacterInfo>> = {
  "🐶": { kind: "dog", name: "Cachorro" },
  "🐱": { kind: "cat", name: "Gato" },
  "🦊": { kind: "fox", name: "Raposa" },
  "🐼": { kind: "panda", name: "Panda" },
  "🐸": { kind: "frog", name: "Sapo" },
  "🐵": { kind: "monkey", name: "Macaco" },
  "🦁": { kind: "lion", name: "Leão" },
  "🐯": { kind: "tiger", name: "Tigre" },
  "🐨": { kind: "koala", name: "Coala" },
  "🐷": { kind: "pig", name: "Porquinho" },
  "🐙": { kind: "octopus", name: "Polvo" },
  "🦄": { kind: "unicorn", name: "Unicórnio" },
  "🐧": { kind: "penguin", name: "Pinguim" },
  "🐢": { kind: "turtle", name: "Tartaruga" },
  "🦖": { kind: "dino", name: "Dino" },
  "🐝": { kind: "bee", name: "Abelha" },
};

const FALLBACK: CharacterInfo = { kind: "dog", name: "Bicho" };

function isAvatar(value: string): value is Avatar {
  return (AVATARS as readonly string[]).includes(value);
}

/** Character for an avatar; unknown values fall back to the dog. */
export function characterFor(avatar: string): CharacterInfo {
  return isAvatar(avatar) ? CHARACTERS[avatar] : FALLBACK;
}
