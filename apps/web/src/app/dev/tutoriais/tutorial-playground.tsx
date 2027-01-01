"use client";

import type { GameInfo, PublicPlayer } from "@party-games/protocol";
import { CAST, TutorialStage, checkTutorial, cn } from "@party-games/ui";
import Link from "next/link";
import { useState } from "react";
import { ControllerTutorial } from "@/components/controller/controller-tutorial";
import { useTvScale } from "@/components/host/host-room";
import { HostTutorial } from "@/components/host/host-tutorial";
import { tutorialLoaders, useTutorial } from "@/games/tutorials";

export type PlaygroundView = "folha" | "tv" | "celular";

interface PlaygroundProps {
  gameId: string | null;
  view: PlaygroundView;
  sceneId: string | null;
  beat: number | null;
}

const PLAYERS: PublicPlayer[] = Object.entries(CAST).map(([id, person], i) => ({
  id,
  ...person,
  connected: true,
  score: 0,
  isVip: i === 0,
  isBot: false,
}));

/** Display names live on the servers; repeated here because the page never opens a room. */
const GAME_NAMES: Readonly<Record<string, string>> = {
  "most-likely": "Quem é mais provável…",
  "elemental-cards": "Duelo Elemental",
  "symbol-match": "Par Perfeito",
  dobradinha: "Dobradinha",
  caleidoscopio: "Caleidoscópio",
  tijolinhos: "Tijolinhos",
  bingo: "Bingo",
  "rei-das-lendas": "Rei das Lendas",
  "dungeon-brawl": "Masmorra do Rolê",
  trivia: "Noite de Trívia",
  ventania: "Ventania",
  "last-one": "Last One",
  poker: "Poker",
  truco: "Truco",
  "porto-sino": "Porto Sino",
  andarilhos: "Andarilhos",
  "rota-estelar": "Rota Estelar",
};

function gameInfo(id: string): GameInfo {
  return {
    id,
    name: GAME_NAMES[id] ?? id,
    description: "",
    minPlayers: 1,
    maxPlayers: 12,
    category: "classic",
    supportsBots: true,
  };
}

export function TutorialPlayground({ gameId, view, sceneId, beat }: PlaygroundProps) {
  if (!gameId || !tutorialLoaders[gameId]) {
    return (
      <main className="flex flex-col gap-3 p-6 text-xl font-bold">
        {Object.keys(tutorialLoaders).map((id) => (
          <p key={id} className="flex gap-4 rounded-xl bg-ink-2/85 p-3">
            <span className="w-56">{id}</span>
            {(["tv", "celular", "folha"] as const).map((v) => (
              <Link key={v} className="underline" href={`/dev/tutoriais?jogo=${id}&tela=${v}`}>
                {v}
              </Link>
            ))}
          </p>
        ))}
      </main>
    );
  }
  if (view === "tv") return <TvPreview gameId={gameId} />;
  if (view === "celular") return <PhonePreview gameId={gameId} />;
  return <Sheet gameId={gameId} sceneId={sceneId} beat={beat} />;
}

function TvPreview({ gameId }: { gameId: string }) {
  useTvScale();
  return (
    // Same box as the real host page: the header (3.25rem) plus the gaps.
    <main className="flex flex-1 flex-col gap-[1.5rem] p-[2rem]">
      <div className="h-[3.25rem]" />
      <HostTutorial
        tutorial={{ gameId, playerIds: PLAYERS.map((p) => p.id), readyIds: ["ana"], startsInMs: null }}
        games={[gameInfo(gameId)]}
        players={PLAYERS}
        onSkip={() => undefined}
      />
    </main>
  );
}

function PhonePreview({ gameId }: { gameId: string }) {
  const [ready, setReady] = useState(false);
  const me = PLAYERS[0];
  if (!me) return null;
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-6">
      <ControllerTutorial
        tutorial={{
          gameId,
          playerIds: PLAYERS.map((p) => p.id),
          readyIds: ready ? [me.id, "beto"] : ["beto"],
          startsInMs: null,
        }}
        games={[gameInfo(gameId)]}
        players={PLAYERS}
        me={me}
        onReady={setReady}
        onSkip={() => undefined}
        onLeave={() => undefined}
        onAskLobby={() => undefined}
      />
    </main>
  );
}

/** Every beat, still, one row per scene. */
function Sheet({ gameId, sceneId, beat }: { gameId: string } & Pick<PlaygroundProps, "sceneId" | "beat">) {
  const tutorial = useTutorial(gameId);
  if (!tutorial) return null;
  const problems = checkTutorial(tutorial);
  const scenes = tutorial.scenes.filter((s) => !sceneId || s.id === sceneId);
  const single = sceneId !== null && beat !== null;
  return (
    <main className="flex flex-col gap-4 bg-ink p-4" data-ready="true">
      {problems.length > 0 && (
        <ul className="rounded-xl bg-rose-600 p-3 font-bold">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
      {scenes.map((scene) => (
        <section key={scene.id}>
          <h2 className="mb-1 font-bold">
            {scene.id}: {scene.title} · {scene.caption} ({scene.durationMs} ms)
          </h2>
          <div className={cn("grid gap-3", single ? "grid-cols-1" : "grid-cols-3")}>
            {scene.beats.map((ms, i) =>
              single && i !== beat ? null : (
                <div key={ms} className="aspect-video">
                  <TutorialStage>
                    <scene.Stage beat={i} />
                    <span className="absolute bottom-0 left-0 z-50 bg-black px-2 text-xs">
                      {i} · {ms} ms
                    </span>
                  </TutorialStage>
                </div>
              ),
            )}
          </div>
        </section>
      ))}
    </main>
  );
}
