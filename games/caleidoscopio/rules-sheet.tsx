"use client";

import { Icon, cn } from "@party-games/ui";
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

/**
 * Dialog; focus moves into it and Escape closes it. `tv`: a centered box for the shared screen
 * (everyone reads it together); otherwise a bottom sheet for the phone.
 */
export function Sheet({
  title,
  onClose,
  children,
  tv = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  tv?: boolean;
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
    <div
      className={cn("fixed inset-0 z-40 flex bg-black/70", tv ? "items-center justify-center p-[3rem]" : "items-end")}
      onClick={tv ? (e) => e.target === e.currentTarget && onClose() : undefined}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "touch-manipulation flex max-h-[92dvh] w-full flex-col gap-3 overflow-y-auto bg-slate-900 p-4 text-white outline-none ring-2 ring-white/20",
          tv ? "max-w-[64rem] rounded-3xl p-[2rem]" : "rounded-t-3xl",
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className={cn("font-black", tv ? "text-[2.5rem]" : "text-2xl")}>{title}</h2>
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

/** "Como jogar": on the TV only (`tv`), so the whole table learns together. */
export function RulesSheet({ onClose, tv = false }: { onClose: () => void; tv?: boolean }) {
  return (
    <Sheet title="Como jogar" onClose={onClose} tv={tv}>
      <ul
        className={cn(
          "flex list-disc flex-col gap-2 pl-5 leading-snug text-white/90",
          tv ? "text-[1.6rem]" : "text-lg",
        )}
      >
        <li>Na sua vez, escolha um forno (ou o meio) e uma cor: você leva TODOS os vidros daquela cor.</li>
        <li>Os outros vidros do forno vão para o meio. Quem pega do meio primeiro leva o marcador (que vai para os cacos).</li>
        <li>Coloque os vidros em uma fileira do preparo: ela só aceita uma cor, e a fileira N cabe N vidros.</li>
        <li>O que não couber (ou o que você mandar de propósito) vira caco e custa pontos no fim da rodada.</li>
        <li>Você não pode usar uma fileira se o vitral daquela linha já tem essa cor.</li>
        <li>Quando todos os vidros acabam, a rodada termina: cada fileira cheia encaixa um vidro no vitral e pontua pelos vizinhos na horizontal e na vertical.</li>
        <li>Quem pegou o marcador começa a próxima rodada.</li>
        <li>O jogo acaba na rodada em que alguém completa uma linha do vitral.</li>
        <li>Bônus no fim: linha completa, coluna completa e cor completa (os 5 vidros).</li>
        <li>Fora da sua vez você pode planejar a jogada no celular: ela fica pronta quando a vez chegar.</li>
      </ul>
    </Sheet>
  );
}
