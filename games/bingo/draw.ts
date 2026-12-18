import type { DrawnBall } from "./types";

/*
 * Lógica do sorteio, sem interface nem relógio (fácil de testar).
 * `remaining` guarda o que ainda está no globo; `drawn`, o que saiu, na ordem.
 */

export interface Globe {
  remaining: number[];
  drawn: DrawnBall[];
}

/**
 * Sorteio justo: escolhe um índice aleatório entre os números que ainda estão no globo e o tira
 * de lá (nunca repete). Devolve o número, ou null se o globo está vazio.
 */
export function drawBall(globe: Globe, random: () => number, atMs: number): number | null {
  if (globe.remaining.length === 0) return null;
  const index = Math.min(globe.remaining.length - 1, Math.floor(random() * globe.remaining.length));
  const [n] = globe.remaining.splice(index, 1);
  if (n === undefined) return null;
  globe.drawn.push({ n, atMs });
  return n;
}

/** Desfaz a última bolinha (clique errado): ela volta ao globo. Devolve o número, ou null. */
export function undoBall(globe: Globe): number | null {
  const last = globe.drawn.pop();
  if (!last) return null;
  globe.remaining.push(last.n);
  globe.remaining.sort((a, b) => a - b);
  return last.n;
}

/** Conjunto dos números já sorteados (para conferir cartelas). */
export function drawnSet(globe: Globe): Set<number> {
  return new Set(globe.drawn.map((b) => b.n));
}
