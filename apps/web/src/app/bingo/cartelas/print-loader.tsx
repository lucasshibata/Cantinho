"use client";

import dynamic from "next/dynamic";

/** A folha usa `crypto` e o endereço da página: só no navegador. */
export const PrintSheet = dynamic(() => import("@party-games/game-bingo/print"), { ssr: false });
