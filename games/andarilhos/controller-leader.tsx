"use client";

import { useState } from "react";
import { PaperButton, CARD } from "./controller-ui";
import { INK } from "./look";

/** Leader only: plays for who everybody is waiting for, after a confirmation. Mount with a `key` per step. */
export function LeaderPlay({ label, locked, onConfirm }: { label: string; locked: boolean; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <PaperButton tone="indigo" className="min-h-11 text-xl leading-tight" disabled={locked} onClick={() => setAsking(true)}>
        {label}
      </PaperButton>
      {asking && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
          <div role="alertdialog" aria-label={label} className="flex w-full max-w-xs flex-col gap-3 rounded-3xl p-4 text-center" style={{ background: CARD, color: INK }}>
            <p className="text-2xl leading-tight">{label}?</p>
            <p className="text-xl leading-tight">O jogo faz a escolha automaticamente.</p>
            <PaperButton
              disabled={locked}
              onClick={() => {
                setAsking(false);
                onConfirm();
              }}
            >
              Confirmar
            </PaperButton>
            <PaperButton quiet onClick={() => setAsking(false)}>
              Cancelar
            </PaperButton>
          </div>
        </div>
      )}
    </>
  );
}
