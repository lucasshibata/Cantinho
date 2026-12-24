"use client";

import {
  ClientMessage,
  isValidRoomCode,
  type HostSnapshot,
} from "@party-games/protocol";
import { BigButton, Icon, Toast } from "@party-games/ui";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { ConnectionOverlay } from "@/components/shared/connection-overlay";
import { HomeLink } from "@/components/shared/home-link";
import { LoadingScreen } from "@/components/shared/loading-screen";
import { MessageScreen } from "@/components/shared/message-screen";
import { ScoreboardCountdown } from "@/components/shared/scoreboard-countdown";
import { useWakeLock } from "@/lib/device/wake-lock";
import { getGameComponents } from "@/games/registry";
import { useHostRoom } from "@/lib/realtime/hooks";
import { MENU_SOUNDS, MENU_SOUND_URLS, menuSoundFor, type MenuState } from "@/lib/menu-sounds";
import { playClip, unlockAudio, usePreloadClips } from "@/lib/sound";
import { strings } from "@/lib/strings";
import { HostLobby } from "./host-lobby";
import { RoomCodeHeader } from "./room-code-header";
import { HostScoreboard } from "./host-scoreboard";
import { HostToolbar } from "./host-toolbar";
import { HostTutorial } from "./host-tutorial";

/** Scales all rem-based sizes with the screen so the TV layout stays readable from the couch. */
export function useTvScale(): void {
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.fontSize;
    root.style.fontSize = "clamp(12px, min(1.05vw, 1.65vh), 44px)";
    return () => {
      root.style.fontSize = previous;
    };
  }, []);
}

/** Menu sounds: room transitions (joins, game picked, start, scoreboard...) and error messages. */
function useHostSounds(snapshot: HostSnapshot | null, errorKey: number | null): void {
  const previous = useRef<MenuState | null>(null);
  usePreloadClips(MENU_SOUND_URLS);

  useEffect(() => {
    if (!snapshot) return;
    const now: MenuState = {
      phase: snapshot.phase,
      players: snapshot.players.length,
      selectedGameId: snapshot.selectedGameId,
    };
    const sound = previous.current && menuSoundFor(previous.current, now);
    if (sound) playClip(sound);
    previous.current = now;
  }, [snapshot]);

  useEffect(() => {
    if (errorKey !== null) playClip(MENU_SOUNDS.error);
  }, [errorKey]);

  useEffect(() => {
    window.addEventListener("pointerdown", unlockAudio, { once: true });
    return () => window.removeEventListener("pointerdown", unlockAudio);
  }, []);
}

function HostGameView({
  snapshot,
  lastEvent,
  sendInput,
}: {
  snapshot: HostSnapshot;
  lastEvent: { key: number; event: unknown } | null;
  sendInput: (input: unknown) => void;
}) {
  if (!snapshot.game) return <LoadingScreen label={strings.host.loading} />;
  const { Host } = getGameComponents(snapshot.game.id);
  return (
    <Host
      view={snapshot.game.view}
      players={snapshot.players}
      lastEvent={lastEvent}
      sendInput={sendInput}
    />
  );
}

export function HostRoom({ code }: { code: string }) {
  const validCode = isValidRoomCode(code);
  const { status, snapshot, error, lastEvent, send, session } = useHostRoom(
    validCode ? code : "----",
  );
  const connected = validCode && (status === "connected" || status === "reconnecting");

  useTvScale();
  useWakeLock(connected);
  useHostSounds(snapshot, error?.key ?? null);

  if (!validCode || status === "closed") {
    return (
      <MessageScreen icon={<Icon name="cross" />} title={strings.closed.title} body={strings.closed.body}>
        <Link
          href="/host/nova"
          className="block min-h-14 rounded-2xl bg-pop-pink px-6 py-4 text-center text-xl font-extrabold text-white shadow-[0_6px_0_0_#9d0d56]"
        >
          {strings.closed.createNew}
        </Link>
        <HomeLink label={strings.closed.home} />
      </MessageScreen>
    );
  }

  if (status === "idle" || status === "connecting" || !snapshot) {
    return (
      <LoadingScreen
        label={status === "reconnecting" ? strings.connection.reconnecting : strings.host.loading}
      />
    );
  }

  return (
    <main className="flex flex-1 flex-col gap-[1.5rem] p-[2rem]">
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-[1rem]">
        <div className="flex items-center gap-[1rem]">
          {(snapshot.phase === "playing" || snapshot.phase === "tutorial") && (
            <BigButton
              variant="ghost"
              block={false}
              onClick={() => send(ClientMessage.ReturnToLobby, {})}
              className="min-h-0 px-[1rem] py-[0.5rem] text-[1.1rem] hover:bg-ink-3"
            >
              <Icon name="back" /> {strings.host.backToLobby}
            </BigButton>
          )}
          <p className="title-pop text-[2.25rem] text-pop-yellow">{strings.app.name}</p>
        </div>
        <RoomCodeHeader code={snapshot.code} />
        <div className="flex justify-end">
          <HostToolbar />
        </div>
      </header>

      {snapshot.phase === "lobby" && <HostLobby snapshot={snapshot} send={send} />}
      {snapshot.phase === "tutorial" && snapshot.tutorial && (
        <HostTutorial
          key={snapshot.tutorial.gameId}
          tutorial={snapshot.tutorial}
          games={snapshot.availableGames}
          players={snapshot.players}
          onSkip={() => send(ClientMessage.SkipTutorial, {})}
        />
      )}
      {snapshot.phase === "playing" && (
        <HostGameView
          snapshot={snapshot}
          lastEvent={lastEvent}
          sendInput={(input) => send(ClientMessage.HostGameInput, { input })}
        />
      )}
      {snapshot.phase === "playing" && (
        <ScoreboardCountdown remainingMs={snapshot.scoreboardInMs} size="tv" />
      )}
      {snapshot.phase === "scoreboard" && <HostScoreboard snapshot={snapshot} send={send} />}

      <Toast
        toastKey={error?.key ?? 0}
        message={error?.message ?? null}
        onDismiss={() => session?.clearError()}
      />
      {status === "reconnecting" && <ConnectionOverlay />}
    </main>
  );
}
