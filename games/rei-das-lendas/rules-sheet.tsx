"use client";

import { Icon } from "@party-games/ui";
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { SWEEP_COST, WIN_FAME } from "./constants";

/** Bottom sheet dialog; focus moves into it and Escape closes it. */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end bg-black/70">
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="touch-manipulation mx-auto flex max-h-[92dvh] w-full max-w-3xl flex-col gap-3 overflow-y-auto rounded-t-3xl bg-slate-900 p-4 text-white outline-none ring-2 ring-white/20"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-black">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-12 min-w-12 touch-manipulation rounded-full bg-ink-2/85 text-2xl font-black ring-1 ring-white/30 focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300"
          >
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function RulesSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Como jogar" onClose={onClose}>
      <ul className="flex list-disc flex-col gap-2 pl-5 text-lg leading-snug text-white/90">
        <li>
          Você é uma criatura lendária. Vence quem chegar a {WIN_FAME} de Fama ou for a última de
          pé.
        </li>
        <li>
          Antes da partida todos escolhem a lenda ao mesmo tempo: quem tocar primeiro fica com ela.
          Quem não escolher a tempo recebe uma por sorteio.
        </li>
        <li>
          Na sua vez, role os dados até 3 vezes. Depois de cada rolagem, toque nos dados que quer
          TROCAR (eles rolam de novo); os outros ficam como estão. Pode parar antes com "Resolver".
        </li>
        <li>
          Para rolar, arraste o copo para cima e solte, ou toque em "Rolar". Não precisa chacoalhar
          o celular.
        </li>
        <li>Três números iguais dão Fama (três 2 = 2 de Fama; cada dado igual a mais soma 1).</li>
        <li>Coração cura (mas não no Olimpo). Raio dá Energia. Pancada dá dano.</li>
        <li>Quem está no Olimpo bate em todos de fora; quem está fora bate em quem está dentro.</li>
        <li>
          Começar a vez no Olimpo dá +2 de Fama; entrar nele dá +1. Se o Olimpo está vazio, quem
          joga entra.
        </li>
        <li>
          Se você está no Olimpo e apanhou, escolhe em segredo: fugir (o atacante entra no seu
          lugar) ou ficar. Se o tempo acabar, você fica.
        </li>
        <li>Com muitas lendas vivas existe também o Santuário, um segundo lugar de briga.</li>
        <li>
          Depois de resolver, use a Energia para comprar cartas da vitrine. "Já" vale na hora;
          "Fixo" fica com você. Trocar a vitrine custa {SWEEP_COST} de Energia.
        </li>
        <li>Vida zerada tira você da partida (você continua assistindo).</li>
      </ul>
    </Sheet>
  );
}
