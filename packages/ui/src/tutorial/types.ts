import type { ComponentType, ReactNode } from "react";
import type { SoundClip, SoundCue } from "../sound";

export interface TutorialStageProps {
  /** Which moment of the scene is on: 0, 1, 2... (index in `TutorialScene.beats`). */
  beat: number;
}

/**
 * One animated scene, watched on the TV. Time only moves the `beat`; the stage is a pure function
 * of it, and everything glides between beats with CSS transitions (see `Actor`).
 */
export interface TutorialScene {
  id: string;
  /** Short headline (pt-BR). */
  title: string;
  /** One short sentence, read from the couch. */
  caption: string;
  /** When each beat starts, in ms from the start of the scene. The first is always 0. */
  beats: readonly number[];
  /** Whole scene, including the pause to take in the last beat. */
  durationMs: number;
  Stage: ComponentType<TutorialStageProps>;
  /** Played by the TV when a beat starts, every time around the loop. */
  sounds?: readonly { beat: number; sound: SoundCue | SoundClip }[];
}

/** One thing the player does on the phone. Listed on the phone while the TV shows the scenes. */
export interface TutorialControl {
  icon: ReactNode;
  /** The gesture: "Toque numa carta". */
  label: string;
  /** What it does: "Joga a carta no centro da mesa". */
  detail: string;
}

/** Default export of `games/<id>/tutorial.tsx`. */
export interface GameTutorial {
  /** How to win, in one sentence. */
  goal: string;
  scenes: readonly TutorialScene[];
  controls: readonly TutorialControl[];
  /** Pictures of the scenes, loaded by the TV at once so none pops up late. Must be a constant. */
  art?: readonly string[];
}
