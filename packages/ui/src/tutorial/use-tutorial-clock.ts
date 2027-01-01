"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePreloadArt } from "../art";
import { playClip, playCue, usePreloadClips } from "../sound";
import type { GameTutorial } from "./types";

const NO_ART: readonly string[] = [];

export interface TutorialClock {
  scene: number;
  beat: number;
  /** Changes every time a scene (re)starts: use it as the React key of the stage. */
  run: number;
  goTo(scene: number): void;
}

/** Plays the scenes one after the other, forever, with their sounds every time around. */
export function useTutorialClock(tutorial: GameTutorial): TutorialClock {
  const count = tutorial.scenes.length;
  const [at, setAt] = useState({ scene: 0, beat: 0, run: 0 });
  const { scene: index, beat, run } = at;
  const scene = tutorial.scenes[index];
  const clips = useMemo(
    () =>
      tutorial.scenes.flatMap((s) =>
        (s.sounds ?? []).flatMap(({ sound }) => (typeof sound === "string" ? [] : [sound.src])),
      ),
    [tutorial],
  );
  usePreloadClips(clips);
  usePreloadArt(tutorial.art ?? NO_ART);

  useEffect(() => {
    if (!scene) return;
    const timers = scene.beats
      .slice(1)
      .map((ms, i) => window.setTimeout(() => setAt((now) => ({ ...now, beat: i + 1 })), ms));
    timers.push(
      window.setTimeout(
        () =>
          setAt((now) => ({
            scene: (index + 1) % count,
            beat: 0,
            run: now.run + 1,
          })),
        scene.durationMs,
      ),
    );
    return () => timers.forEach((id) => window.clearTimeout(id));
    // `run` restarts the timers when the same scene is chosen again.
  }, [scene, index, count, run]);

  useEffect(() => {
    for (const { beat: when, sound } of scene?.sounds ?? []) {
      if (when !== beat) continue;
      if (typeof sound === "string") playCue(sound);
      else playClip(sound);
    }
  }, [scene, beat, run]);

  const goTo = useCallback(
    (next: number) =>
      setAt((now) => ({
        scene: (next + count) % count,
        beat: 0,
        run: now.run + 1,
      })),
    [count],
  );

  return { scene: index, beat, run, goTo };
}
