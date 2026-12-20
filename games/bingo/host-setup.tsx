"use client";

import { BigButton, Icon } from "@party-games/ui";
import { useState } from "react";
import { GLOBE_FRAMES, parrotArt } from "./art";
import { PaperModal, SetupOptions, VoiceNotice } from "./panels";
import type { ControlInput, HostView } from "./types";
import type { VoiceStatus } from "./voice";

/** Tela de início da TV: prêmios, cartelas de papel e o botão que ativa o som e começa. */
export function Setup({
  view,
  send,
  onStart,
  voiceStatus,
}: {
  view: HostView;
  send: (input: ControlInput) => void;
  onStart: () => void;
  voiceStatus: VoiceStatus;
}) {
  const [paperOpen, setPaperOpen] = useState(false);
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-6">
      <div className="flex items-center justify-center gap-8">
        <img src={GLOBE_FRAMES[0]} alt="" className="h-40 w-auto" draggable={false} />
        <div className="text-center">
          <h1 className="font-pixel text-[7rem] font-black leading-none text-white">BINGO</h1>
          <p className="mt-2 text-2xl text-white/85">
            75 bolinhas. A TV sorteia, fala e confere; cada celular já tem a sua cartela.
          </p>
        </div>
        <img src={parrotArt("parado")} alt="" className="h-44 w-auto" draggable={false} />
      </div>
      <div className="rounded-3xl bg-ink-2/85 p-6">
        <SetupOptions
          settings={view.settings}
          onConfigure={(patch) => send({ type: "configure", ...patch })}
          disabled={!view.controls.canConfigureMode}
        />
      </div>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => setPaperOpen(true)}
          className="rounded-2xl bg-ink-2/85 px-6 py-4 text-xl font-extrabold text-white ring-2 ring-white/30 hover:ring-amber-300"
        >
          <Icon name="cards" /> Cartelas de papel
          <span className="ml-3 rounded-full bg-amber-300 px-3 py-0.5 text-ink">
            {view.paperCount}
          </span>
        </button>
        <BigButton block={false} className="px-10 text-2xl" onClick={onStart}>
          <Icon name="sound" /> Ativar som e começar
        </BigButton>
      </div>
      <VoiceNotice status={voiceStatus} />
      {paperOpen && (
        <PaperModal view={view} send={send} onClose={() => setPaperOpen(false)} />
      )}
    </div>
  );
}
