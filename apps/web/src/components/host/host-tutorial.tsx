"use client";

import type { GameInfo, PublicPlayer, TutorialInfo } from "@party-games/protocol";
import {
  BigButton,
  Icon,
  PlayerAvatar,
  TutorialStage,
  cn,
  useTutorialClock,
  type GameTutorial,
} from "@party-games/ui";
import { useEffect } from "react";
import { gameIconUrl } from "@/games/hub-art";
import { useTutorial } from "@/games/tutorials";
import { strings } from "@/lib/strings";
import { tutorialStatus } from "@/lib/tutorial-status";

interface HostTutorialProps {
  tutorial: TutorialInfo;
  games: readonly GameInfo[];
  players: readonly PublicPlayer[];
  onSkip(): void;
}

/** The "how to play" screen on the TV: scenes in a loop until everybody is ready. */
export function HostTutorial({ tutorial, games, players, onSkip }: HostTutorialProps) {
  const script = useTutorial(tutorial.gameId);
  const name = games.find((g) => g.id === tutorial.gameId)?.name ?? "";
  const icon = gameIconUrl(tutorial.gameId);

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[1fr_24rem] gap-[1.5rem]">
      {script ? (
        <Scenes script={script} />
      ) : (
        <p className="grid place-items-center text-[1.6rem] font-bold">{strings.tutorial.loading}</p>
      )}
      <aside className="flex min-h-0 flex-col gap-[1rem] rounded-[1.5rem] bg-ink-2/85 p-[1.25rem]">
        <div className="flex items-center gap-[1rem]">
          {/* eslint-disable-next-line @next/next/no-img-element -- small static .webp */}
          {icon && <img src={icon} alt="" className="size-[5.5rem] shrink-0" draggable={false} />}
          <h1 className="font-hub text-balance text-[2.6rem] font-normal leading-[0.9] text-pop-yellow">
            {name}
          </h1>
        </div>
        {script && (
          <p className="text-[1.35rem] font-bold leading-snug">
            <span className="text-pop-cyan">{strings.tutorial.goal}:</span> {script.goal}
          </p>
        )}
        <ReadyList tutorial={tutorial} players={players} onSkip={onSkip} />
      </aside>
    </div>
  );
}

const ARROW =
  "grid size-[3.5rem] place-items-center rounded-full bg-ink-2/85 text-[1.6rem] ring-1 ring-white/30 hover:bg-ink-3 focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300";

function Scenes({ script }: { script: GameTutorial }) {
  const { scene: index, beat, run, goTo } = useTutorialClock(script);
  const scene = script.scenes[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") goTo(index + 1);
      if (e.key === "ArrowLeft") goTo(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, index]);

  if (!scene) return null;
  return (
    <section className="flex min-h-0 min-w-0 flex-col gap-[1rem]" aria-label={strings.tutorial.badge}>
      {/* The stage has no size of its own: it fills this box (absolute, so the height is definite). */}
      <div className="relative min-h-[20rem] flex-1">
        <div className="absolute inset-0">
          <TutorialStage key={run}>
            <scene.Stage beat={beat} />
          </TutorialStage>
        </div>
      </div>
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-[1rem] rounded-[1.5rem] bg-ink-2/85 px-[1rem] py-[0.6rem]">
        <button
          type="button"
          aria-label={strings.tutorial.previous}
          onClick={() => goTo(index - 1)}
          className={ARROW}
        >
          <Icon name="back" />
        </button>
        <div className="flex flex-col items-center gap-[0.4rem] text-center">
          <h2 key={`t${index}`} className="animate-pop-in text-[2.2rem] font-black leading-none text-pop-yellow">
            {scene.title}
          </h2>
          <p className="text-[1.75rem] font-bold leading-tight">{scene.caption}</p>
          <div className="flex gap-[0.6rem] pt-[0.2rem]">
            {script.scenes.map((s, i) => (
              <button
                key={s.id}
                type="button"
                aria-label={strings.tutorial.scene(i + 1, s.title)}
                aria-current={i === index}
                onClick={() => goTo(i)}
                className={cn(
                  "h-[0.8rem] rounded-full transition-all focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
                  i === index ? "w-[2.4rem] bg-pop-yellow" : "w-[0.8rem] bg-white/60",
                )}
              />
            ))}
          </div>
        </div>
        <button
          type="button"
          aria-label={strings.tutorial.next}
          onClick={() => goTo(index + 1)}
          className={cn(ARROW, "rotate-180")}
        >
          <Icon name="back" />
        </button>
      </div>
    </section>
  );
}

function ReadyList({ tutorial, players, onSkip }: Omit<HostTutorialProps, "games">) {
  const { seated, readyIds, missing } = tutorialStatus(tutorial, players);
  const starting = tutorial.startsInMs !== null;

  return (
    <div className="mt-auto flex flex-col gap-[0.9rem]">
      <p aria-live="polite" className="text-[1.35rem] font-extrabold leading-tight">
        {starting ? (
          <span className="text-pop-yellow">{strings.tutorial.everyoneReady}</span>
        ) : (
          <>
            {strings.tutorial.readyCount(seated.length - missing.length, seated.length)}
            <span className="block text-[1.05rem] font-bold text-white/85">
              {strings.tutorial.pressReady}
            </span>
          </>
        )}
      </p>
      <ul className="grid grid-cols-2 gap-x-[0.75rem] gap-y-[0.6rem]">
        {seated.map((player) => {
          const ready = readyIds.has(player.id);
          return (
            <li key={player.id} className="flex min-w-0 items-center gap-[0.6rem]">
              <div className="relative shrink-0">
                <PlayerAvatar player={player} size="sm" className={cn(!ready && "opacity-60")} />
                {ready && (
                  <span className="animate-pop-in absolute -bottom-[0.3rem] -right-[0.3rem] grid size-[1.5rem] place-items-center rounded-full bg-emerald-400 text-[1rem] text-ink">
                    <Icon name="check" />
                  </span>
                )}
              </div>
              <span
                className={cn(
                  "truncate text-[1.2rem] font-extrabold",
                  ready ? "text-emerald-300" : "text-white/85",
                )}
              >
                {player.name}
              </span>
            </li>
          );
        })}
      </ul>
      <BigButton
        variant="secondary"
        disabled={starting}
        onClick={onSkip}
        className="min-h-0 py-[0.8rem] text-[1.25rem]"
      >
        {strings.tutorial.skip}
      </BigButton>
    </div>
  );
}
