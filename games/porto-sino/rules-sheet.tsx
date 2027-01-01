"use client";

import { Icon } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { frame } from "./art";
import { COPIES, FORCED_COUP_COINS, HAND_SIZE } from "./constants";
import { ActionGlyph, CharacterTag } from "./look";
import { ACTION_TEXT, CHARACTER_GUIDE } from "./text";
import { CHARACTERS } from "./types";

const BASICS = [
  `Cada pessoa tem ${HAND_SIZE} influências secretas. Há ${COPIES} cartas de cada personagem. Quem perde as duas está fora; vence quem sobrar.`,
  "Na sua vez, faça uma ação. Você pode dizer que tem qualquer personagem, mesmo sem a carta.",
  "Quem duvidar pode contestar. Se a carta existir, quem contestou perde 1 influência e a carta é trocada. Se for blefe, quem blefou perde 1 e nada acontece.",
  "Um bloqueio também é uma declaração e pode ser contestado. Roubo e Sombra: só o alvo bloqueia. Ajuda do Porto: qualquer adversário.",
  "Sombra desmascarada devolve as moedas. Sombra bloqueada não devolve.",
  `Com ${FORCED_COUP_COINS} moedas ou mais, o Golpe é obrigatório. Golpe não tem bloqueio nem contestação.`,
];

const ITEM = "rounded-xl bg-[#123a55] px-3 py-2";

export function RulesSheet({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/70" onClick={onClose}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Como jogar"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="flex max-h-[85dvh] w-full touch-manipulation flex-col gap-2 overflow-y-auto p-5 text-white outline-none"
        style={frame("panel", "20px")}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-2xl">Como jogar</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="grid size-12 place-items-center text-2xl" style={frame("dark", "12px")}>
            <Icon name="close" />
          </button>
        </div>
        <ul className="grid gap-2 text-lg leading-snug">
          {BASICS.map((rule) => (
            <li key={rule} className={ITEM}>
              {rule}
            </li>
          ))}
        </ul>
        <h3 className="text-xl text-pop-yellow">Para todos</h3>
        <ul className="grid gap-2 text-lg leading-snug">
          {(["odd_job", "aid", "coup"] as const).map((kind) => (
            <li key={kind} className={ITEM}>
              <ActionGlyph kind={kind} /> {ACTION_TEXT[kind].name}: {ACTION_TEXT[kind].effect}.
            </li>
          ))}
        </ul>
        <h3 className="text-xl text-pop-yellow">Personagens</h3>
        <ul className="grid gap-2 text-lg leading-snug">
          {CHARACTERS.map((character) => (
            <li key={character} className={ITEM}>
              <CharacterTag character={character} />
              <p>{[CHARACTER_GUIDE[character].action, CHARACTER_GUIDE[character].blocks].filter(Boolean).join(". ")}.</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
