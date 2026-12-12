"use client";

import type { ControllerViewProps, HostViewProps } from "@party-games/game-sdk";
import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { strings } from "@/lib/strings";

export type HostComponent = ComponentType<HostViewProps<unknown>>;
export type ControllerComponent = ComponentType<ControllerViewProps<unknown, unknown>>;

export interface GameComponents {
  Host: HostComponent;
  Controller: ControllerComponent;
  /** Motion games own all touch gestures (no scroll/zoom); the rest keep native scrolling. */
  lockTouch?: boolean;
  /**
   * Phone layout the game is designed for. "landscape": the controller uses the whole screen
   * width and a phone held upright is asked to turn sideways (`RotatePrompt`). Default: portrait.
   */
  orientation?: "landscape";
}

/*
 * Each game package default-exports its components from `./host` and `./controller`.
 * Views are `unknown` at the protocol level, so the typed components are widened here once.
 */
function widenHost<HV>(component: ComponentType<HostViewProps<HV>>): HostComponent {
  return component as unknown as HostComponent;
}

function widenController<PV, I>(
  component: ComponentType<ControllerViewProps<PV, I>>,
): ControllerComponent {
  return component as unknown as ControllerComponent;
}

const gameRegistry: Record<string, GameComponents> = {
  "dungeon-brawl": {
    Host: widenHost(dynamic(() => import("@party-games/game-dungeon-brawl/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-dungeon-brawl/controller"), { ssr: false }),
    ),
  },
  bowling: {
    lockTouch: true,
    Host: widenHost(dynamic(() => import("@party-games/game-bowling/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-bowling/controller"), { ssr: false }),
    ),
  },
  "table-tennis": {
    lockTouch: true,
    Host: widenHost(dynamic(() => import("@party-games/game-table-tennis/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-table-tennis/controller"), { ssr: false }),
    ),
  },
  "most-likely": {
    Host: widenHost(dynamic(() => import("@party-games/game-most-likely/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-most-likely/controller"), { ssr: false }),
    ),
  },
  "symbol-match": {
    Host: widenHost(dynamic(() => import("@party-games/game-symbol-match/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-symbol-match/controller"), { ssr: false }),
    ),
  },
  dobradinha: {
    orientation: "landscape",
    Host: widenHost(dynamic(() => import("@party-games/game-dobradinha/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-dobradinha/controller"), { ssr: false }),
    ),
  },
  calcadao: {
    orientation: "landscape",
    Host: widenHost(dynamic(() => import("@party-games/game-calcadao/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-calcadao/controller"), { ssr: false }),
    ),
  },
  "rei-da-praca": {
    orientation: "landscape",
    Host: widenHost(dynamic(() => import("@party-games/game-rei-da-praca/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-rei-da-praca/controller"), { ssr: false }),
    ),
  },
  "elemental-cards": {
    Host: widenHost(
      dynamic(() => import("@party-games/game-elemental-cards/host"), { ssr: false }),
    ),
    Controller: widenController(
      dynamic(() => import("@party-games/game-elemental-cards/controller"), { ssr: false }),
    ),
  },
};

function UnknownGameView({ view }: { view: unknown }) {
  return (
    <div className="mx-auto max-w-3xl rounded-3xl bg-ink-2/85 p-6">
      <h2 className="text-2xl font-black">{strings.unknownGame.title}</h2>
      <p className="mt-2 text-white/85">{strings.unknownGame.note}</p>
      <pre className="mt-4 max-h-[50vh] overflow-auto rounded-xl bg-black/40 p-4 text-sm">
        {JSON.stringify(view, null, 2)}
      </pre>
    </div>
  );
}

const fallback: GameComponents = {
  Host: ({ view }) => <UnknownGameView view={view} />,
  Controller: ({ view }) => <UnknownGameView view={view} />,
};

export function getGameComponents(gameId: string): GameComponents {
  return Object.hasOwn(gameRegistry, gameId) ? (gameRegistry[gameId] ?? fallback) : fallback;
}
