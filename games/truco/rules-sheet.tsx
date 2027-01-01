"use client";

import { Icon } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { frame } from "./art";
import { CARDS_PER_HAND, DECK_LABEL, TARGET, VARIANT_RULES } from "./constants";
import { deckRanks } from "./deck";
import { deckText } from "./text";
import type { CardRules } from "./types";

function rules(options: CardRules): string[] {
  const { variant, deck } = options;
  const r = VARIANT_RULES[variant];
  const raises = r.raises.map((x) => `${x.name} ${x.value}`).join(", ");
  return [
    `Cada um recebe ${CARDS_PER_HAND} cartas. A mão é uma melhor de 3 vazas e a partida vai a ${TARGET} tentos.`,
    `${DECK_LABEL[deck]}: ${deckText(options)}.`,
    `Força, da menor para a maior: ${deckRanks(deck).join(", ")}. As manilhas ganham de todas.`,
    variant === "paulista"
      ? `Manilhas: o valor seguinte ao da carta virada (depois do 3 vem ${deck === "full" ? "o 4" : "a Q"}). Entre elas, da menor para a maior: ouros, espadas, copas, paus (o zap).`
      : "Manilhas fixas, da maior para a menor: 4 de paus (zap), 7 de copas, ás de espadas, 7 de ouros.",
    `A mão vale ${r.base}. Aumentos: ${raises}.`,
    "Truco só na sua vez. Quem recebe aceita, corre ou aumenta. Correr entrega o valor anterior. O mesmo time não aumenta duas vezes seguidas.",
    "Empate na 1ª vaza: quem ganhar a 2ª leva. Empate na 2ª ou na 3ª: leva quem ganhou a 1ª. Empate na 1ª e na 2ª: a 3ª decide. Três empates: ninguém pontua.",
    "Da 2ª vaza em diante dá para jogar a carta encoberta: ela não tem força.",
    `${r.specialLabel}: o time com ${r.specialAt} vê as cartas dos parceiros e decide. Jogando, vale ${r.specialValue}; correndo, o adversário ganha ${r.specialRun}. Sem truco.`,
    variant === "paulista"
      ? `${r.specialAt} a ${r.specialAt}: cartas escondidas até do dono, sem truco, e quem vencer leva a partida.`
      : `${r.specialAt} a ${r.specialAt}: joga-se valendo ${r.specialValue}, sem truco.`,
    "Sinais com o parceiro são ao vivo, na cara dura.",
  ];
}

export function RulesSheet({ options, onClose }: { options: CardRules; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="fixed inset-0 z-40 flex items-end bg-black/70" onClick={onClose}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Como jogar"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="mx-auto flex max-h-[85dvh] w-full max-w-md touch-manipulation flex-col gap-3 overflow-y-auto rounded-t-3xl bg-ink-2 p-4 text-white outline-none ring-2 ring-white/30"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-2xl leading-tight">{VARIANT_RULES[options.variant].label}</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="grid size-12 shrink-0 place-items-center text-2xl" style={frame("dark", "12px")}>
            <Icon name="close" />
          </button>
        </div>
        <ul className="grid gap-2 text-lg leading-snug">
          {rules(options).map((rule) => (
            <li key={rule} className="px-4 py-3" style={frame("board", "12px")}>
              {rule}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
