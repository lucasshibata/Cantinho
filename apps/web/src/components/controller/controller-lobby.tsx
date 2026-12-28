"use client";

import {
  ClientMessage,
  sanitizePlayerName,
  type PlayerSnapshot,
  type PublicPlayer,
} from "@party-games/protocol";
import { BigButton, PlayerAvatar } from "@party-games/ui";
import { useState } from "react";
import { BotControls } from "@/components/shared/bot-controls";
import { GamePicker } from "@/components/shared/game-picker";
import { Standings } from "@/components/shared/standings";
import type { RoomConnection } from "@/lib/realtime/hooks";
import { strings } from "@/lib/strings";
import { FullscreenButton } from "./fullscreen-button";
import { LeaveButton } from "./leave-button";
import { ProfileFields } from "./profile-fields";
import { VipTransfer } from "./vip-transfer";

interface ControllerLobbyProps {
  snapshot: PlayerSnapshot;
  me: PublicPlayer;
  send: RoomConnection<PlayerSnapshot>["send"];
  onLeave(): void;
}

export function ControllerLobby({ snapshot, me, send, onLeave }: ControllerLobbyProps) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(me.name);
  const [avatar, setAvatar] = useState(me.avatar);

  const startEditing = () => {
    setName(me.name);
    setAvatar(me.avatar);
    setEditing(true);
  };

  const save = () => {
    const clean = sanitizePlayerName(name);
    if (!clean) return;
    send(ClientMessage.UpdateProfile, { name: clean, avatar });
    setEditing(false);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-2">
        <LeaveButton onLeave={onLeave} />
        <FullscreenButton />
      </div>
      <section className="flex flex-col items-center gap-3 rounded-3xl bg-ink-2/85 p-4 text-center">
        <h1 className="title-pop text-xl">{strings.controller.inRoom}</h1>
        <PlayerAvatar player={me} size="lg" />
        <p className="text-2xl font-black">{me.name}</p>
        <p className="text-white/85">{strings.controller.lookAtTv}</p>
      </section>

      <Standings players={snapshot.players} highlightId={me.id} />

      {editing ? (
        <section className="flex flex-col gap-4 rounded-3xl bg-ink-2/75 p-5">
          <ProfileFields
            name={name}
            avatar={avatar}
            onNameChange={setName}
            onAvatarChange={setAvatar}
          />
          <div className="grid grid-cols-2 gap-3">
            <BigButton variant="secondary" onClick={() => setEditing(false)}>
              {strings.controller.cancel}
            </BigButton>
            <BigButton onClick={save} disabled={!sanitizePlayerName(name)}>
              {strings.controller.save}
            </BigButton>
          </div>
        </section>
      ) : (
        <BigButton variant="secondary" onClick={startEditing}>
          {strings.controller.editProfile}
        </BigButton>
      )}

      {me.isVip ? (
        <div className="flex flex-col gap-3">
          <p className="text-center font-bold text-pop-yellow">{strings.controller.vipHint}</p>
          <VipTransfer players={snapshot.players} me={me} send={send} />
          <BotControls
            players={snapshot.players}
            game={snapshot.availableGames.find((g) => g.id === snapshot.selectedGameId)}
            onAdd={() => send(ClientMessage.AddBot, {})}
            onRemove={(playerId) => send(ClientMessage.RemoveBot, { playerId })}
          />
          <GamePicker
            games={snapshot.availableGames}
            selectedGameId={snapshot.selectedGameId}
            playerCount={snapshot.players.length}
            humanCount={snapshot.players.filter((p) => !p.isBot).length}
            onSelect={(gameId) => send(ClientMessage.SelectGame, { gameId })}
            onStart={() => send(ClientMessage.StartGame, {})}
          />
        </div>
      ) : (
        <p className="text-center text-lg font-bold text-white/85">
          {strings.controller.waitingHost}
        </p>
      )}
    </div>
  );
}
