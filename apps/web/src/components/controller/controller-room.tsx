"use client";

import { ClientMessage, isValidRoomCode, type PlayerSnapshot } from "@party-games/protocol";
import { BigButton, Toast, cn } from "@party-games/ui";
import Link from "next/link";
import { useCallback } from "react";
import { ConnectionOverlay } from "@/components/shared/connection-overlay";
import { LoadingScreen } from "@/components/shared/loading-screen";
import { MessageScreen } from "@/components/shared/message-screen";
import { getGameComponents } from "@/games/registry";
import { useWakeLock } from "@/lib/device/wake-lock";
import { usePlayerRoom } from "@/lib/realtime/hooks";
import { strings } from "@/lib/strings";
import { ControllerLobby } from "./controller-lobby";
import { ControllerScoreboard } from "./controller-scoreboard";
import { JoinForm } from "./join-form";

function BackHome({ label }: { label: string }) {
  return (
    <Link href="/" className="text-center text-lg font-bold text-white/70 underline">
      {label}
    </Link>
  );
}

export function ControllerRoom({ code }: { code: string }) {
  const validCode = isValidRoomCode(code);
  const room = usePlayerRoom(validCode ? code : "----");
  const { status, snapshot, session, closedReason, error, lastEvent, send } = room;
  const inRoom = validCode && (status === "connected" || status === "reconnecting");

  useWakeLock(inRoom);
  const dismissError = useCallback(() => session?.clearError(), [session]);

  if (!validCode) {
    return (
      <MessageScreen emoji="🤔" title={strings.controller.invalidCode}>
        <BackHome label={strings.controller.back} />
      </MessageScreen>
    );
  }

  if (status === "idle" || (status === "connecting" && !snapshot)) {
    return <LoadingScreen label={strings.connection.connecting} />;
  }

  if (status === "closed") {
    if (closedReason === "kicked") {
      return (
        <MessageScreen
          emoji="👋"
          title={strings.controller.kickedTitle}
          body={strings.controller.kickedBody}
        >
          <BackHome label={strings.closed.home} />
        </MessageScreen>
      );
    }
    if (closedReason === "room_closing") {
      return (
        <MessageScreen
          emoji="🛑"
          title={strings.controller.closingTitle}
          body={strings.controller.closingBody}
        >
          <BackHome label={strings.closed.home} />
        </MessageScreen>
      );
    }
    if (closedReason === "lost") {
      return (
        <MessageScreen
          emoji="📡"
          title={strings.controller.lostTitle}
          body={strings.controller.lostBody}
        >
          {session && (
            <BigButton onClick={() => void session.restore()}>
              {strings.controller.retryJoin}
            </BigButton>
          )}
          <BackHome label={strings.closed.home} />
        </MessageScreen>
      );
    }
    if (closedReason === "left") {
      return (
        <MessageScreen emoji="👋" title={strings.controller.leave}>
          <BackHome label={strings.closed.home} />
        </MessageScreen>
      );
    }
    // no_session: nothing to restore, show the join form.
    return session ? <JoinForm code={code} session={session} /> : null;
  }

  const me = snapshot?.players.find((player) => player.id === snapshot.you);
  if (!snapshot || !me) return <LoadingScreen label={strings.connection.connecting} />;

  return (
    <main
      className={cn(
        "mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-6",
        // In-game the controller is one fixed screen: no page scroll while playing.
        snapshot.phase === "playing" &&
          "h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-none gap-3 overflow-hidden py-3",
      )}
    >
      {snapshot.phase === "lobby" && <ControllerLobby snapshot={snapshot} me={me} send={send} />}
      {snapshot.phase === "playing" && (
        <PlayingView snapshot={snapshot} me={me} send={send} lastEvent={lastEvent} />
      )}
      {snapshot.phase === "scoreboard" && (
        <ControllerScoreboard snapshot={snapshot} me={me} send={send} />
      )}

      <Toast toastKey={error?.key ?? 0} message={error?.message ?? null} onDismiss={dismissError} />
      {status === "reconnecting" && <ConnectionOverlay />}
    </main>
  );
}

interface PlayingViewProps {
  snapshot: PlayerSnapshot;
  me: PlayerSnapshot["players"][number];
  send: ReturnType<typeof usePlayerRoom>["send"];
  lastEvent: ReturnType<typeof usePlayerRoom>["lastEvent"];
}

function PlayingView({ snapshot, me, send, lastEvent }: PlayingViewProps) {
  if (!snapshot.game)
    return <p className="text-center text-lg font-bold">{strings.controller.waitingGame}</p>;
  const { Controller } = getGameComponents(snapshot.game.id);
  return (
    <div className="controls flex min-h-0 flex-1 flex-col">
      {!snapshot.isParticipant && (
        <p className="mb-2 rounded-xl bg-white/10 px-3 py-2 text-center text-sm font-bold">
          {strings.controller.spectator}
        </p>
      )}
      <Controller
        view={snapshot.game.view}
        me={me}
        players={snapshot.players}
        sendInput={(input) => send(ClientMessage.GameInput, { input })}
        lastEvent={lastEvent}
      />
    </div>
  );
}
