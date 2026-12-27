"use client";

import {
  AVATARS,
  errorMessages,
  sanitizePlayerName,
  storageKeys,
  type Avatar,
} from "@party-games/protocol";
import { BigButton, RoomCodeBadge } from "@party-games/ui";
import { useState, type FormEvent } from "react";
import { HomeLink } from "@/components/shared/home-link";
import type { RoomSession } from "@/lib/realtime/session";
import type { PlayerSnapshot } from "@party-games/protocol";
import { strings } from "@/lib/strings";
import { ProfileFields } from "./profile-fields";

function isAvatar(value: string | null): value is Avatar {
  return value !== null && (AVATARS as readonly string[]).includes(value);
}

function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function randomAvatar(): Avatar {
  return AVATARS[Math.floor(Math.random() * AVATARS.length)] ?? AVATARS[0];
}

export function JoinForm({
  code,
  session,
}: {
  code: string;
  session: RoomSession<PlayerSnapshot>;
}) {
  // The form only mounts after the session check (never during SSR/hydration), so reading storage here is safe.
  const [name, setName] = useState(() => readStored(storageKeys.playerName) ?? "");
  const [avatar, setAvatar] = useState<Avatar>(() => {
    const stored = readStored(storageKeys.playerAvatar);
    return isAvatar(stored) ? stored : randomAvatar();
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const clean = sanitizePlayerName(name);
    if (!clean) {
      setError(errorMessages.invalid_name);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      localStorage.setItem(storageKeys.playerName, clean);
      localStorage.setItem(storageKeys.playerAvatar, avatar);
    } catch {
      /* ignore */
    }
    try {
      await session.join(clean, avatar);
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : strings.errors.generic);
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex flex-1 w-full max-w-md flex-col gap-6 px-5 pt-8 pb-4">
      <header className="flex flex-col items-center gap-3 text-center">
        <h1 className="title-pop text-xl">{strings.controller.joinTitle}</h1>
        <RoomCodeBadge code={code} />
      </header>
      <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
        <ProfileFields
          name={name}
          avatar={avatar}
          onNameChange={setName}
          onAvatarChange={setAvatar}
        />
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-500/20 p-3 text-center font-bold text-rose-200"
          >
            {error}
          </p>
        )}
        {/* Stays reachable while the avatar grid scrolls on small phones. */}
        <div className="sticky bottom-0 z-10 -mx-5 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-4">
          <BigButton type="submit" disabled={busy}>
            {busy ? strings.controller.joining : strings.controller.join}
          </BigButton>
        </div>
      </form>
      <HomeLink label={strings.closed.home} className="min-h-12 text-lg" />
    </main>
  );
}
