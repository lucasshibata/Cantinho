"use client";

import { useCallback, useEffect, useState } from "react";
import type { Marker } from "./card-grid";

/* Preferências do jogador, só neste celular (não vão para o servidor). */

export interface BingoPrefs {
  marker: Marker;
  /** Mostra como marcadas as casas cujos números já saíram (sem mandar input). */
  autoMark: boolean;
  /** Números maiores; com várias cartelas, uma de cada vez. */
  bigCard: boolean;
}

export const DEFAULT_PREFS: BingoPrefs = { marker: "stamp", autoMark: false, bigCard: false };

const STORAGE_KEY = "pg:bingo:prefs";
const MARKERS: readonly Marker[] = ["stamp", "bean", "corn"];

export function parsePrefs(raw: string | null): BingoPrefs {
  if (!raw) return DEFAULT_PREFS;
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null) return DEFAULT_PREFS;
    const o = data as Record<string, unknown>;
    return {
      marker: MARKERS.find((m) => m === o.marker) ?? DEFAULT_PREFS.marker,
      autoMark: typeof o.autoMark === "boolean" ? o.autoMark : DEFAULT_PREFS.autoMark,
      bigCard: typeof o.bigCard === "boolean" ? o.bigCard : DEFAULT_PREFS.bigCard,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function usePrefs(): [BingoPrefs, (patch: Partial<BingoPrefs>) => void] {
  const [prefs, setPrefs] = useState<BingoPrefs>(DEFAULT_PREFS);
  useEffect(() => {
    try {
      setPrefs(parsePrefs(window.localStorage.getItem(STORAGE_KEY)));
    } catch {
      /* sem storage: usa o padrão */
    }
  }, []);
  const update = useCallback((patch: Partial<BingoPrefs>) => {
    setPrefs((current) => {
      const next = { ...current, ...patch };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignora */
      }
      return next;
    });
  }, []);
  return [prefs, update];
}
