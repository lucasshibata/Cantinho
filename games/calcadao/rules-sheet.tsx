"use client";

import { Icon } from "@party-games/ui";
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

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
        className="touch-manipulation flex max-h-[92dvh] w-full flex-col gap-3 overflow-y-auto rounded-t-3xl bg-slate-900 p-4 text-white outline-none ring-2 ring-white/20"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-black">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-12 min-w-12 rounded-full bg-ink-2/85 text-2xl font-black ring-1 ring-white/30 focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300"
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
        <li>Na sua vez, escolha um monte (ou o meio) e uma cor: você leva TODAS as pedras daquela cor.</li>
        <li>As outras pedras do monte vão para o meio. Quem pega do meio primeiro leva o marcador (que vai para o entulho).</li>
        <li>Coloque as pedras em uma fileira do preparo: ela só aceita uma cor, e a fileira N cabe N pedras.</li>
        <li>O que não couber (ou o que você mandar de propósito) cai no entulho e custa pontos no fim da rodada.</li>
        <li>Você não pode usar uma fileira se a calçada daquela linha já tem essa cor.</li>
        <li>Quando todas as pedras acabam, a rodada termina: cada fileira cheia põe uma pedra na calçada e pontua pelas vizinhas na horizontal e na vertical.</li>
        <li>Quem pegou o marcador começa a próxima rodada.</li>
        <li>O jogo acaba na rodada em que alguém completa uma linha da calçada.</li>
        <li>Bônus no fim: linha completa, coluna completa e cor completa (as 5 pedras).</li>
        <li>Fora da sua vez você pode planejar a jogada: ela fica pronta quando a vez chegar.</li>
      </ul>
    </Sheet>
  );
}
