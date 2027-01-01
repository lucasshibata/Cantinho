"use client";

import type { ControllerViewProps, HostViewProps } from "@party-games/game-sdk";
import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { PhoneOrientation } from "@/lib/device/orientation";
import { strings } from "@/lib/strings";

export type HostComponent = ComponentType<HostViewProps<unknown>>;
export type ControllerComponent = ComponentType<ControllerViewProps<unknown, unknown>>;

export interface GameComponents {
  Host: HostComponent;
  Controller: ControllerComponent;
  /** Motion games own all touch gestures (no scroll/zoom); the rest keep native scrolling. */
  lockTouch?: boolean;
  /**
   * Phone orientation the game requires (`RotatePrompt` covers the screen otherwise, no way to
   * dismiss). "landscape": the controller also uses the whole screen width. "portrait": a phone
   * lying down must stand up. Default: none enforced.
   */
  orientation?: PhoneOrientation;
}

/*
 * Each game package default-exports its components from `./host` and `./controller`.
 * Views are `unknown` at the protocol level, so the typed components are widened here once.
 */
function widenHost<HV, I>(component: ComponentType<HostViewProps<HV, I>>): HostComponent {
  return component as unknown as HostComponent;
}

function widenController<PV, I>(
  component: ComponentType<ControllerViewProps<PV, I>>,
): ControllerComponent {
  return component as unknown as ControllerComponent;
}

const gameRegistry: Record<string, GameComponents> = {
  "dungeon-brawl": {
    orientation: "portrait",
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
  caleidoscopio: {
    orientation: "landscape",
    Host: widenHost(dynamic(() => import("@party-games/game-caleidoscopio/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-caleidoscopio/controller"), { ssr: false }),
    ),
  },
  "rei-das-lendas": {
    orientation: "landscape",
    Host: widenHost(dynamic(() => import("@party-games/game-rei-das-lendas/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-rei-das-lendas/controller"), { ssr: false }),
    ),
  },
  tijolinhos: {
    orientation: "landscape",
    Host: widenHost(dynamic(() => import("@party-games/game-tijolinhos/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-tijolinhos/controller"), { ssr: false }),
    ),
  },
  bingo: {
    Host: widenHost(dynamic(() => import("@party-games/game-bingo/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-bingo/controller"), { ssr: false }),
    ),
  },
  trivia: {
    orientation: "portrait",
    Host: widenHost(dynamic(() => import("@party-games/game-trivia/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-trivia/controller"), { ssr: false }),
    ),
  },
  ventania: {
    orientation: "portrait",
    Host: widenHost(dynamic(() => import("@party-games/game-ventania/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-ventania/controller"), { ssr: false }),
    ),
  },
  "last-one": {
    orientation: "landscape",
    Host: widenHost(dynamic(() => import("@party-games/game-last-one/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-last-one/controller"), { ssr: false }),
    ),
  },
  truco: {
    orientation: "portrait",
    Host: widenHost(dynamic(() => import("@party-games/game-truco/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-truco/controller"), { ssr: false }),
    ),
  },
  poker: {
    orientation: "portrait",
    Host: widenHost(dynamic(() => import("@party-games/game-poker/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-poker/controller"), { ssr: false }),
    ),
  },
  andarilhos: {
    orientation: "portrait",
    Host: widenHost(dynamic(() => import("@party-games/game-andarilhos/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-andarilhos/controller"), { ssr: false }),
    ),
  },
  "porto-sino": {
    orientation: "portrait",
    Host: widenHost(dynamic(() => import("@party-games/game-porto-sino/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-porto-sino/controller"), { ssr: false }),
    ),
  },
  "rota-estelar": {
    orientation: "portrait",
    Host: widenHost(dynamic(() => import("@party-games/game-rota-estelar/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-rota-estelar/controller"), { ssr: false }),
    ),
  },
  magnatas: {
    orientation: "portrait",
    Host: widenHost(dynamic(() => import("@party-games/game-magnatas/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-magnatas/controller"), { ssr: false }),
    ),
  },
  "ultima-sirene": {
    orientation: "landscape",
    Host: widenHost(dynamic(() => import("@party-games/game-ultima-sirene/host"), { ssr: false })),
    Controller: widenController(
      dynamic(() => import("@party-games/game-ultima-sirene/controller"), { ssr: false }),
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
