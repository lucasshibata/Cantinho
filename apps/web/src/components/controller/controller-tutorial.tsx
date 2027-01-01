"use client";

import type { GameInfo, PublicPlayer, TutorialInfo } from "@party-games/protocol";
import { BigButton, Icon, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { getGameComponents } from "@/games/registry";
import { useTutorial } from "@/games/tutorials";
import { vibrate } from "@/lib/device/vibrate";
import { strings } from "@/lib/strings";
import { tutorialStatus } from "@/lib/tutorial-status";
import { FullscreenButton } from "./fullscreen-button";
import { LeaveButton } from "./leave-button";
import { LobbyButton } from "./lobby-button";

interface ControllerTutorialProps {
  tutorial: TutorialInfo;
  games: readonly GameInfo[];
  players: readonly PublicPlayer[];
  me: PublicPlayer;
  onReady(ready: boolean): void;
  onSkip(): void;
  onLeave(): void;
  /** VIP: back to the lobby, after a question. */
  onAskLobby(): void;
}

function ControlRow({ icon, label, detail }: { icon: ReactNode; label: string; detail: string }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-ink-2/85 p-3">
      <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-ink-3 text-2xl text-pop-yellow">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-lg font-black leading-tight">{label}</span>
        <span className="block text-base font-semibold leading-snug text-white/85">{detail}</span>
      </span>
    </li>
  );
}

/** The phone while the TV teaches the game: what each gesture does, and "Estou pronto!". */
export function ControllerTutorial({
  tutorial,
  games,
  players,
  me,
  onReady,
  onSkip,
  onLeave,
  onAskLobby,
}: ControllerTutorialProps) {
  const script = useTutorial(tutorial.gameId);
  const { orientation } = getGameComponents(tutorial.gameId);
  const name = games.find((g) => g.id === tutorial.gameId)?.name ?? "";
  const { readyIds, missing } = tutorialStatus(tutorial, players);
  const seated = tutorial.playerIds.includes(me.id);
  const ready = readyIds.has(me.id);
  const others = missing.filter((p) => p.id !== me.id);

  let waiting: string | null = null;
  if (tutorial.startsInMs !== null) waiting = strings.tutorial.everyoneReady;
  else if (others.length > 2) waiting = strings.tutorial.waitingMany(others.length);
  else if (others.length > 0)
    waiting = strings.tutorial.waitingFor(others.map((p) => p.name).join(" e "));

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <LeaveButton onLeave={onLeave} />
        {me.isVip && <LobbyButton onAsk={onAskLobby} />}
        <FullscreenButton />
      </div>

      <div className="rounded-3xl bg-ink-2/85 p-4 text-center">
        <h1 className="title-pop text-balance text-xl">{name}</h1>
        {script && <p className="mt-2 text-balance text-lg font-bold leading-snug">{script.goal}</p>}
      </div>

      <section>
        <h2 className="mb-2 text-xl font-black">{strings.tutorial.controlsTitle}</h2>
        <ul className="flex flex-col gap-2">
          {orientation && <ControlRow icon={<Icon name="phone" className={cn(orientation === "landscape" && "rotate-90")} />} {...strings.tutorial[orientation]} />}
          {script?.controls.map((control) => <ControlRow key={control.label} {...control} />)}
        </ul>
      </section>

      <div className="sticky bottom-0 z-10 mt-auto flex flex-col gap-2 rounded-t-3xl bg-ink-2 px-3 pb-3 pt-2 text-center">
        {seated ? (
          <>
            <p
              aria-live="polite"
              className={cn(
                "min-h-6 text-base font-extrabold leading-snug",
                tutorial.startsInMs !== null && "text-pop-yellow",
              )}
            >
              {ready && waiting ? waiting : strings.tutorial.watchTv}
            </p>
            <BigButton
              aria-pressed={ready}
              onClick={() => {
                vibrate(30);
                onReady(!ready);
              }}
              className={cn(
                "touch-manipulation",
                ready && "bg-emerald-400! text-ink! shadow-[0_6px_0_0_#047857]!",
              )}
            >
              {ready ? (
                <>
                  <Icon name="check" /> {strings.tutorial.readyDone}
                  <span className="block text-sm font-bold">{strings.tutorial.undoReady}</span>
                </>
              ) : (
                strings.tutorial.ready
              )}
            </BigButton>
          </>
        ) : (
          <p className="py-2 font-extrabold">
            {strings.tutorial.spectator}
          </p>
        )}
        {me.isVip && tutorial.startsInMs === null && (
          <button
            type="button"
            onClick={onSkip}
            className="min-h-11 touch-manipulation rounded-xl text-base font-extrabold underline underline-offset-4"
          >
            {strings.tutorial.skipVip}
          </button>
        )}
      </div>
    </div>
  );
}
