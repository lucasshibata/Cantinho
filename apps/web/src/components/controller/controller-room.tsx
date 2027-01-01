"use client";

import {
  ClientMessage,
  isValidRoomCode,
  type PlayerSnapshot,
  type RoomPhase,
} from "@party-games/protocol";
import { BigButton, Icon, Toast, cn } from "@party-games/ui";
import { useCallback, useEffect, useState } from "react";
import { unlockAudio, useMuted } from "@/lib/sound";
import { ConnectionOverlay } from "@/components/shared/connection-overlay";
import { HomeLink } from "@/components/shared/home-link";
import { LoadingScreen } from "@/components/shared/loading-screen";
import { MessageScreen } from "@/components/shared/message-screen";
import { ScoreboardCountdown } from "@/components/shared/scoreboard-countdown";
import { getGameComponents } from "@/games/registry";
import { useBackGuard } from "@/lib/device/back-guard";
import { unlockOrientation } from "@/lib/device/orientation";
import { useWakeLock } from "@/lib/device/wake-lock";
import { usePlayerRoom } from "@/lib/realtime/hooks";
import { strings } from "@/lib/strings";
import { ConfirmPrompt } from "./confirm-prompt";
import { ControllerLobby } from "./controller-lobby";
import { ControllerScoreboard } from "./controller-scoreboard";
import { ControllerTutorial } from "./controller-tutorial";
import { FullscreenButton } from "./fullscreen-button";
import { JoinGate } from "./join-gate";
import { LeaveButton } from "./leave-button";
import { LobbyButton } from "./lobby-button";
import { RotatePrompt } from "./rotate-prompt";

function BackHome({ label }: { label: string }) {
  return <HomeLink label={label} className="text-lg" />;
}

export function ControllerRoom({ code }: { code: string }) {
  const validCode = isValidRoomCode(code);
  const room = usePlayerRoom(validCode ? code : "----");
  const { status, snapshot, session, closedReason, error, lastEvent, send } = room;
  const inRoom = validCode && (status === "connected" || status === "reconnecting");

  useWakeLock(inRoom);
  const backGuard = useBackGuard(inRoom);
  const phase = snapshot?.phase;
  /** Phase in which the VIP asked to go back to the lobby; null = no question open. */
  const [lobbyAskedIn, setLobbyAskedIn] = useState<RoomPhase | null>(null);
  // The match ended, or the TV went back first: the question no longer makes sense.
  if (lobbyAskedIn && lobbyAskedIn !== phase) setLobbyAskedIn(null);
  const askLobby = () => setLobbyAskedIn(phase ?? null);
  // iPhones only allow audio started inside a tap, and suspend it again when the screen locks:
  // every tap (re)opens it, otherwise the sounds of the games would stay silent.
  useEffect(() => {
    window.addEventListener("click", unlockAudio);
    window.addEventListener("touchend", unlockAudio);
    return () => {
      window.removeEventListener("click", unlockAudio);
      window.removeEventListener("touchend", unlockAudio);
    };
  }, []);
  // Orientation the running game requires (web registry), if any.
  const required =
    snapshot?.phase === "playing" && snapshot.game
      ? getGameComponents(snapshot.game.id).orientation
      : undefined;
  // A lock made for the previous game (Android) must not outlive it: e.g. leaving a landscape
  // game for one played upright.
  useEffect(() => unlockOrientation(), [required]);
  const dismissError = useCallback(() => session?.clearError(), [session]);
  const onLeave = useCallback(() => void session?.leave(), [session]);

  if (!validCode) {
    return (
      <MessageScreen icon={<Icon name="question" />} title={strings.controller.invalidCode}>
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
          icon={<Icon name="hand" />}
          title={strings.controller.kickedTitle}
          body={strings.controller.kickedBody}
        >
          <BackHome label={strings.closed.home} />
        </MessageScreen>
      );
    }
    if (closedReason === "replaced") {
      return (
        <MessageScreen
          icon={<Icon name="signal" />}
          title={strings.controller.replacedTitle}
          body={strings.controller.replacedBody}
        >
          <BackHome label={strings.closed.home} />
        </MessageScreen>
      );
    }
    if (closedReason === "room_closing") {
      return (
        <MessageScreen
          icon={<Icon name="cross" />}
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
          icon={<Icon name="signal" />}
          title={strings.controller.lostTitle}
          body={strings.controller.lostBody}
        >
          {session && (
            <BigButton onClick={() => session.retry()}>{strings.controller.retryJoin}</BigButton>
          )}
          <BackHome label={strings.closed.home} />
        </MessageScreen>
      );
    }
    if (closedReason === "left") {
      return (
        <MessageScreen icon={<Icon name="hand" />} title={strings.controller.leave}>
          <BackHome label={strings.closed.home} />
        </MessageScreen>
      );
    }
    // no_session: nothing to restore, show the join form if the room still exists.
    return session ? <JoinGate code={code} session={session} /> : null;
  }

  const me = snapshot?.players.find((player) => player.id === snapshot.you);
  if (!snapshot || !me) return <LoadingScreen label={strings.connection.connecting} />;
  const landscapeGame = required === "landscape";

  return (
    <main
      className={cn(
        "mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-6",
        // In-game the controller is one fixed screen: no page scroll while playing.
        snapshot.phase === "playing" &&
          "h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-none gap-3 overflow-hidden py-3",
        // Landscape games use the whole width of a phone turned sideways.
        landscapeGame &&
          "max-w-none px-3 py-2 landscape:px-[max(0.75rem,env(safe-area-inset-left))]",
      )}
    >
      {snapshot.phase === "lobby" && (
        <ControllerLobby snapshot={snapshot} me={me} send={send} onLeave={onLeave} />
      )}
      {snapshot.phase === "tutorial" && snapshot.tutorial && (
        <ControllerTutorial
          tutorial={snapshot.tutorial}
          games={snapshot.availableGames}
          players={snapshot.players}
          me={me}
          onReady={(ready) => send(ClientMessage.TutorialReady, { ready })}
          onSkip={() => send(ClientMessage.SkipTutorial, {})}
          onLeave={onLeave}
          onAskLobby={askLobby}
        />
      )}
      {snapshot.phase === "playing" && (
        <PlayingView
          snapshot={snapshot}
          me={me}
          send={send}
          lastEvent={lastEvent}
          onLeave={onLeave}
          onAskLobby={askLobby}
        />
      )}
      {snapshot.phase === "scoreboard" && (
        <ControllerScoreboard snapshot={snapshot} me={me} send={send} onLeave={onLeave} />
      )}

      <Toast toastKey={error?.key ?? 0} message={error?.message ?? null} onDismiss={dismissError} />
      {status === "reconnecting" && <ConnectionOverlay />}
      {snapshot.phase === "playing" && (
        <ScoreboardCountdown remainingMs={snapshot.scoreboardInMs} size="phone" />
      )}
      {required && <RotatePrompt to={required} onLeave={onLeave} />}
      {lobbyAskedIn && me.isVip && (
        <ConfirmPrompt
          icon="back"
          title={strings.controller.lobbyTitle}
          body={
            phase === "playing"
              ? strings.controller.lobbyBody
              : strings.controller.lobbyBodyTutorial
          }
          cancelLabel={
            phase === "playing"
              ? strings.controller.lobbyStay
              : strings.controller.lobbyStayTutorial
          }
          confirmLabel={strings.controller.backToLobbyVip}
          onCancel={() => setLobbyAskedIn(null)}
          onConfirm={() => {
            setLobbyAskedIn(null);
            send(ClientMessage.ReturnToLobby, {});
          }}
        />
      )}
      {backGuard.asked && (
        <ConfirmPrompt
          icon="exit"
          title={strings.controller.backTitle}
          body={strings.controller.backBody}
          cancelLabel={strings.controller.backStay}
          confirmLabel={strings.controller.leaveButton}
          onCancel={backGuard.dismiss}
          onConfirm={onLeave}
        />
      )}
    </main>
  );
}

interface PlayingViewProps {
  snapshot: PlayerSnapshot;
  me: PlayerSnapshot["players"][number];
  send: ReturnType<typeof usePlayerRoom>["send"];
  lastEvent: ReturnType<typeof usePlayerRoom>["lastEvent"];
  onLeave(): void;
  onAskLobby(): void;
}

function PlayingView({ snapshot, me, send, lastEvent, onLeave, onAskLobby }: PlayingViewProps) {
  const { muted, toggle } = useMuted();
  if (!snapshot.game)
    return <p className="text-center text-lg font-bold">{strings.controller.waitingGame}</p>;
  const { Controller, lockTouch } = getGameComponents(snapshot.game.id);
  return (
    // Motion games lock touch gestures; the others must stay scrollable.
    <div className={cn("flex min-h-0 flex-1 flex-col", lockTouch && "controls")}>
      <div className="mb-1 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <LeaveButton onLeave={onLeave} compact />
          {me.isVip && <LobbyButton onAsk={onAskLobby} compact />}
        </div>
        <div className="flex items-center gap-1">
          <FullscreenButton compact />
          <button
            type="button"
            aria-label={muted ? strings.host.unmute : strings.host.mute}
            onClick={() => {
              unlockAudio();
              toggle();
            }}
            className="touch-manipulation rounded-xl px-2 py-1 text-lg"
          >
            <Icon name={muted ? "mute" : "sound"} />
          </button>
        </div>
      </div>
      {!snapshot.isParticipant && (
        <p className="mb-2 rounded-xl bg-ink-2/85 px-3 py-2 text-center text-sm font-bold">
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
