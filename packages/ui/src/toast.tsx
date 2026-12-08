"use client";

import { useEffect } from "react";
import { cn } from "./cn";

export interface ToastProps {
  /** Changing the key re-shows the toast even with the same message. */
  toastKey: number;
  message: string | null;
  onDismiss: () => void;
  durationMs?: number;
  className?: string;
}

/** Transient message that dismisses itself. Render once per screen. */
export function Toast({ toastKey, message, onDismiss, durationMs = 4000, className }: ToastProps) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(timer);
  }, [toastKey, message, durationMs, onDismiss]);

  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-6 z-50 mx-auto w-fit max-w-[90vw] animate-pop-in rounded-2xl",
        "bg-rose-500 px-6 py-4 text-center text-lg font-extrabold text-white shadow-2xl",
        className,
      )}
    >
      {message}
    </div>
  );
}
