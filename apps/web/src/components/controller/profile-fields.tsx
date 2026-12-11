"use client";

import { AVATARS, MAX_PLAYER_NAME_LENGTH, type Avatar } from "@party-games/protocol";
import { CharacterPortrait, characterName } from "@party-games/characters";
import { cn } from "@party-games/ui";
import { strings } from "@/lib/strings";

/** Outfit color in the picker: the real color is assigned by the server on join. */
const PICKER_OUTFIT = "#8b5cf6";

interface ProfileFieldsProps {
  name: string;
  avatar: Avatar;
  onNameChange(name: string): void;
  onAvatarChange(avatar: Avatar): void;
  /** Player color, once the server has assigned one. */
  color?: string;
}

/** Name input + avatar picker, shared by the join form and the profile editor. */
export function ProfileFields({
  name,
  avatar,
  onNameChange,
  onAvatarChange,
  color = PICKER_OUTFIT,
}: ProfileFieldsProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <label
          htmlFor="player-name"
          className="text-sm font-bold uppercase tracking-widest text-white/85"
        >
          {strings.controller.nameLabel}
        </label>
        <input
          id="player-name"
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          maxLength={MAX_PLAYER_NAME_LENGTH + 4}
          autoComplete="nickname"
          autoCorrect="off"
          placeholder={strings.controller.namePlaceholder}
          className="w-full rounded-2xl border-4 border-white/20 bg-ink-2 px-4 py-4 text-2xl font-extrabold placeholder:text-white/30 focus:border-pop-cyan focus:outline-none"
        />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-bold uppercase tracking-widest text-white/85">
          {strings.controller.avatarLabel}
        </legend>
        <div className="controls grid grid-cols-4 gap-3">
          {AVATARS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onAvatarChange(option)}
              aria-pressed={option === avatar}
              aria-label={characterName(option)}
              className={cn(
                "touch-manipulation flex aspect-square items-center justify-center overflow-hidden rounded-2xl text-4xl transition-transform",
                "focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
                option === avatar
                  ? "scale-105 bg-pop-violet ring-4 ring-pop-yellow"
                  : "bg-ink-2/85 active:scale-95",
              )}
            >
              <CharacterPortrait
                avatar={option}
                color={color}
                className="flex h-full w-full items-center justify-center object-cover"
              />
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
