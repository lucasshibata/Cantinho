"use client";

import { Icon, cn } from "@party-games/ui";
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

/** Bottom sheet dialog; focus moves into it and Escape closes it. */
export function Sheet({
  title,
  onClose,
  children,
  alert = false,
}: {
  title: string;
  onClose?: () => void;
  children: ReactNode;
  alert?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    if (!onClose) return;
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
        role={alert ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-label={title}
        className={cn(
          "touch-manipulation flex max-h-[90dvh] w-full flex-col gap-3 overflow-y-auto rounded-t-3xl bg-slate-900 p-4 text-white outline-none ring-2 ring-white/20",
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-black">{title}</h2>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="min-h-12 min-w-12 rounded-full bg-ink-2/85 text-2xl font-black ring-1 ring-white/30 focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300"
            >
              <Icon name="close" />
            </button>
          )}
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
        <li>Na sua vez, jogue uma carta de valor igual ou maior que o valor em jogo.</li>
        <li>Valor igual DOBRA: o valor em jogo vira o dobro!</li>
        <li>Você também pode jogar um par de cartas iguais: vale a soma, e precisa ser igual ou maior.</li>
        <li>Curinga vale o número que você escolher (ou copia a carta do par).</li>
        <li>Passa a vez só passa a sua vez, sem mudar o valor em jogo. Inverte muda o sentido (não existe com 2 jogadores).</li>
        <li>Sem jogada boa? Pegue a pilha: as cartas vão para a sua pilha de pontos e você abre a próxima subida.</li>
        <li>Quem abre a subida pode jogar qualquer carta.</li>
        <li>Depois de jogar, compre cartas até o limite da mão e finalize o turno.</li>
        <li>Esqueceu de comprar e finalizou? Você recebe as cartas do mesmo jeito e pega a carta &quot;Ops! Esqueci!&quot;. Só existe uma: ela passa para o próximo que esquecer, e quem estiver com ela no fim da rodada perde 1 ponto.</li>
        <li>No fim da rodada, quem tem MAIS cartas na pilha ganha 1 ponto; quem tem menos ganha mais pontos. Empates dividem a posição.</li>
        <li>Vence quem somar mais pontos no fim das rodadas.</li>
      </ul>
    </Sheet>
  );
}
