"use client";

import { BigButton, Icon, cn } from "@party-games/ui";
import { useEffect, useRef, type ReactNode } from "react";

/* Caixa no centro da tela (TV e celular): fecha com Esc, no X ou clicando fora. */

export function Modal({
  title,
  onClose,
  children,
  className,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "flex max-h-full w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-3xl bg-ink-2 p-5 ring-2 ring-white/20",
          className,
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-black text-white">{title}</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-full p-2 text-2xl text-white/85 hover:bg-white/10"
          >
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Pergunta "tem certeza?" antes de ações que não voltam (nova partida, desfazer). */
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal title={title} onClose={onCancel}>
      <p className="text-lg text-white/85">{message}</p>
      <div className="flex gap-3">
        <BigButton variant="secondary" onClick={onCancel}>
          Cancelar
        </BigButton>
        <BigButton
          variant="danger"
          onClick={() => {
            onConfirm();
            onCancel();
          }}
        >
          {confirmLabel}
        </BigButton>
      </div>
    </Modal>
  );
}
