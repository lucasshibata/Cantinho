"use client";

import { AVATARS, MAX_PLAYER_NAME_LENGTH, type Avatar } from "@party-games/protocol";
import { cn } from "@party-games/ui";
import { strings } from "@/lib/strings";

interface ProfileFieldsProps {
  name: string;
  avatar: Avatar;
  onNameChange(name: string): void;
  onAvatarChange(avatar: Avatar): void;
}

/** Name input + avatar picker, shared by the join form and the profile editor. */
export function ProfileFields({ name, avatar, onNameChange, onAvatarChange }: ProfileFieldsProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <label
          htmlFor="player-name"
          className="text-sm font-bold uppercase tracking-widest text-white/70"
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
        <legend className="mb-2 text-sm font-bold uppercase tracking-widest text-white/70">
          {strings.controller.avatarLabel}
        </legend>
        <div className="controls grid grid-cols-4 gap-3">
          {AVATARS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onAvatarChange(option)}
              aria-pressed={option === avatar}
              aria-label={option}
              className={cn(
                "touch-manipulation flex aspect-square items-center justify-center rounded-2xl text-4xl transition-transform",
                "focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
                option === avatar
                  ? "scale-105 bg-pop-violet ring-4 ring-pop-yellow"
                  : "bg-white/10 active:scale-95",
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
