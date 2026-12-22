"use client";

import { Icon, cn } from "@party-games/ui";
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { MAX_GROUP_SIZE, MIN_MELD_SIZE, OPENING_MELD_SIZE, PENALTY_TILES, RACK_SIZE } from "./constants";

function Sheet({
  title,
  onClose,
  children,
  tv,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  tv: boolean;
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
      className={cn("fixed inset-0 z-40 flex bg-black/70", tv ? "items-center justify-center p-8" : "items-end")}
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
          tv ? "max-w-[72rem] rounded-3xl p-8" : "rounded-t-3xl",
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

/** "Como jogar" for the TV (`tv`, centered box) and the phone (bottom sheet). */
export function RulesSheet({ tv = false, onClose }: { tv?: boolean; onClose: () => void }) {
  const items: ReactNode[] = [
    <>
      <b>Objetivo:</b> ficar sem peças no suporte. Cada um começa com {RACK_SIZE}.
    </>,
    <>
      <b>Grupo:</b> {MIN_MELD_SIZE} ou {MAX_GROUP_SIZE} peças com o mesmo número e cores diferentes.
    </>,
    <>
      <b>Sequência:</b> {MIN_MELD_SIZE} ou mais peças da mesma cor, em números seguidos (o 13 não volta ao 1).
    </>,
    <>
      <b>Curinga:</b> vale qualquer peça. Se pegar um curinga da mesa, use-o na mesma jogada em outro conjunto.
      Não precisa pôr outra peça no lugar dele, mas todos os conjuntos da mesa têm que continuar válidos.
    </>,
    <>
      <b>Abertura:</b> na primeira jogada da rodada, baixe pelo menos um conjunto de {OPENING_MELD_SIZE} peças só do seu
      suporte (sem pontuação mínima). Com ele, na mesma vez você já pode mexer nas peças da mesa.
    </>,
    <>
      <b>A vez:</b> monte conjuntos novos ou complete os da mesa; ou compre 1 peça do monte (e passe a vez).
    </>,
    <>
      <b>Depois de abrir</b> você pode mexer na mesa toda: separar, juntar e trocar peças, desde que no fim todos
      os conjuntos sejam válidos e você tenha colocado pelo menos uma peça sua.
    </>,
    <>
      <b>No celular:</b> toque nas peças que quer levar (do suporte e de um conjunto da mesa) e depois no lugar.
      “Dividir” corta o conjunto na linha amarela. Uma peça repetida no meio de uma sequência já divide sozinha: um 6
      em 3 a 9 vira 3 a 6 e 6 a 9.
    </>,
    <>
      <b>Cores nas peças:</b> mostram o que cada jogador mudou na última vez dele. Linha cheia: veio do suporte;
      tracejada: mudou de conjunto.
    </>,
    <>
      <b>Tempo:</b> se acabar com a mesa inválida, tudo volta ao começo da vez e você compra {PENALTY_TILES} peças.
    </>,
    <>
      <b>Fim:</b> quem esvazia o suporte grita “Tijolinhos!” e ganha a soma das peças dos outros; os outros perdem os
      pontos que sobraram (curinga vale 30). Sem monte e sem jogadas, vence quem tem menos pontos.
    </>,
  ];
  return (
    <Sheet title="Como jogar" onClose={onClose} tv={tv}>
      <ul className={cn("flex list-disc flex-col gap-2 pl-5 leading-snug text-white/90", tv ? "text-[1.5rem]" : "text-base")}>
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </Sheet>
  );
}
