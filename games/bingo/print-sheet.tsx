"use client";

import { BigButton, Icon } from "@party-games/ui";
import { useEffect, useState } from "react";
import { CardGrid } from "./card-grid";
import { MAX_PAPER_CARDS } from "./constants";
import { cardFromId, isValidCardId, normalizeCardId, randomCardId } from "./cards";

/*
 * Folha de cartelas para imprimir (ou "Salvar como PDF" na janela de impressão do navegador).
 * Cada cartela leva o ID: na TV, "Conferir cartela" com esse ID confere a mesma cartela.
 * Os IDs ficam no endereço (?ids=...), então dá para reimprimir a mesma folha depois.
 */

export const MAX_PRINT_CARDS = MAX_PAPER_CARDS;
const DEFAULT_COUNT = 6;

/** Aleatório do navegador (crypto) para os IDs impressos. */
function cryptoRandom(): number {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return (buffer[0] ?? 0) / 4294967296;
}

/** Sorteia `count` IDs de cartela diferentes (aleatório do navegador). */
export function newCardIds(count: number): string[] {
  const ids = new Set<string>();
  while (ids.size < count) ids.add(randomCardId(cryptoRandom));
  return [...ids];
}

function idsFromUrl(): string[] | null {
  const raw = new URLSearchParams(window.location.search).get("ids");
  if (!raw) return null;
  const ids = raw
    .split(",")
    .map(normalizeCardId)
    .filter(isValidCardId)
    .slice(0, MAX_PRINT_CARDS);
  return ids.length > 0 ? [...new Set(ids)] : null;
}

function saveToUrl(ids: readonly string[]): void {
  const url = new URL(window.location.href);
  url.searchParams.set("ids", ids.join(","));
  window.history.replaceState(null, "", url);
}

export default function BingoPrintSheet() {
  const [ids, setIds] = useState<string[]>([]);
  const [count, setCount] = useState(DEFAULT_COUNT);

  useEffect(() => {
    const fromUrl = idsFromUrl();
    const initial = fromUrl ?? newCardIds(DEFAULT_COUNT);
    setIds(initial);
    setCount(initial.length);
    if (!fromUrl) saveToUrl(initial);
  }, []);

  const generate = () => {
    const next = newCardIds(Math.min(MAX_PRINT_CARDS, Math.max(1, count)));
    setIds(next);
    saveToUrl(next);
  };

  return (
    <div className="bingo-print mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 print:max-w-none print:p-0">
      <div className="flex flex-col gap-4 rounded-3xl bg-ink-2/85 p-5 print:hidden">
        <h1 className="text-3xl font-black text-white">Cartelas de bingo para imprimir</h1>
        <p className="text-white/85">
          Imprima e distribua. Quem gritar BINGO no papel diz o código da cartela e a TV confere em
          “Conferir cartela”. Para PDF, escolha “Salvar como PDF” na janela de impressão. Este
          endereço guarda as cartelas: abra de novo para reimprimir as mesmas.
        </p>
        <p className="rounded-2xl bg-amber-300 px-4 py-2 font-bold text-ink">
          Registre as cartelas na TV (Cartelas de papel) para ela avisar quando alguém estiver por
          uma.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 font-bold text-white">
            Quantas cartelas
            <input
              type="number"
              min={1}
              max={MAX_PRINT_CARDS}
              value={count}
              onChange={(e) => setCount(Number(e.target.value) || 1)}
              className="w-28 rounded-xl bg-ink px-3 py-2 text-xl text-white ring-2 ring-white/30"
            />
          </label>
          <BigButton block={false} variant="secondary" onClick={generate}>
            <Icon name="reroll" /> Gerar cartelas novas
          </BigButton>
          <BigButton block={false} onClick={() => window.print()}>
            Imprimir / PDF
          </BigButton>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 print:grid-cols-2 print:gap-8">
        {ids.map((id) => (
          <div
            key={id}
            className="flex break-inside-avoid flex-col gap-2 rounded-3xl bg-white p-4 text-black print:rounded-none print:p-2"
          >
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-black tracking-[0.2em]">BINGO</span>
              <span className="font-mono text-xl font-bold">#{id}</span>
            </div>
            <CardGrid cells={cardFromId(id).cells} print className="text-[2rem]" />
          </div>
        ))}
      </div>
    </div>
  );
}
