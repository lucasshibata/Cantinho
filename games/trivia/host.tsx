"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import { playClip, useEventSound, usePreloadClips } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { HOST_ART } from "./art";
import { HostControls } from "./host-controls";
import { Final } from "./host-final";
import type { Players } from "./host-player";
import { Answering, Reading, Reveal } from "./host-question";
import { Ranking, RoundIntro } from "./host-ranking";
import { HostSetup } from "./host-setup";
import { LibraryBackdrop, TriviaStyles, usePreloadArt } from "./look";
import { SOUND_URLS, soundFor, uploadSound } from "./sounds";
import type { HostInput, HostView } from "./types";

/** Som de cada mudança da view (nada na primeira: recarregar a TV fica mudo). */
function useViewSounds(view: HostView): void {
  usePreloadClips(SOUND_URLS);
  const previous = useRef(view);
  useEffect(() => {
    const clip = soundFor(previous.current, view);
    previous.current = view;
    if (clip) playClip(clip);
  }, [view]);
}

function Screen({ view, players }: { view: HostView; players: Players }) {
  switch (view.phase) {
    case "setup":
      return null;
    case "round_intro":
      return <RoundIntro view={view} />;
    case "reading":
      return <Reading key={view.step} view={view} />;
    case "answering":
      return <Answering key={view.step} view={view} players={players} />;
    case "reveal":
      return <Reveal view={view} />;
    case "leaderboard":
    case "round_ranking":
      return <Ranking view={view} players={players} />;
    case "final":
      return <Final view={view} players={players} />;
  }
}

export default function TriviaHost({
  view,
  players,
  sendInput,
  lastEvent,
}: HostViewProps<HostView, HostInput>) {
  useEventSound(lastEvent, uploadSound);
  useViewSounds(view);
  usePreloadArt(HOST_ART);

  if (view.phase === "setup") {
    return (
      <>
        <TriviaStyles />
        <LibraryBackdrop />
        <HostSetup
          view={view}
          playerCount={players.filter((p) => p.connected && !p.isBot).length}
          sendInput={sendInput}
        />
      </>
    );
  }

  return (
    // O conteúdo é absoluto para nunca esticar a página: na TV não há rolagem.
    <div className="relative min-h-0 w-full flex-1 text-white">
      <TriviaStyles />
      <LibraryBackdrop />
      <div className="absolute inset-0 flex flex-col gap-[1rem]">
        <Screen view={view} players={players} />
        <HostControls view={view} sendInput={sendInput} />
      </div>
    </div>
  );
}
