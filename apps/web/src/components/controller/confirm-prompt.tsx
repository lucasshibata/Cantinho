"use client";

import { BigButton, Icon, type IconName } from "@party-games/ui";

interface ConfirmPromptProps {
  icon: IconName;
  title: string;
  body: string;
  /** The safe way out, first and focused. */
  cancelLabel: string;
  confirmLabel: string;
  onCancel(): void;
  onConfirm(): void;
}

/** Full-screen question before something that can't be undone, over everything else on the phone. */
export function ConfirmPrompt(props: ConfirmPromptProps) {
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 overflow-y-auto bg-ink/95 p-6 text-center text-white landscape:gap-3 landscape:p-4"
    >
      <Icon name={props.icon} className="text-6xl text-amber-300 landscape:text-4xl" />
      <h2 id="confirm-title" className="text-3xl">
        {props.title}
      </h2>
      <p id="confirm-body" className="text-lg text-white/85">
        {props.body}
      </p>
      <div className="flex w-full max-w-xs flex-col gap-3 landscape:max-w-lg landscape:flex-row">
        <BigButton autoFocus onClick={props.onCancel}>
          {props.cancelLabel}
        </BigButton>
        <BigButton variant="danger" onClick={props.onConfirm}>
          {props.confirmLabel}
        </BigButton>
      </div>
    </div>
  );
}
