import type { Confirmation } from "./controller-logic";

/** In-page confirmation, in the middle of the screen: a double tap below never lands on "yes". */
export function ConfirmDialog({ text, onConfirm, onCancel }: { text: Confirmation; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid touch-manipulation place-items-center bg-ink/90 p-4">
      <div role="alertdialog" aria-label={text.title} className="flex w-full max-w-xs flex-col gap-3 rounded-3xl bg-ink-3 p-4 text-center ring-4 ring-white/40">
        <p className="text-3xl leading-tight text-pop-yellow">{text.title}</p>
        <p className="text-xl leading-tight">{text.body}</p>
        <button type="button" onClick={onConfirm} className="min-h-14 rounded-2xl bg-rose-600 px-3 text-2xl ring-2 ring-white/50">
          {text.confirm}
        </button>
        <button type="button" onClick={onCancel} className="min-h-14 rounded-2xl bg-ink-2 px-3 text-2xl ring-2 ring-white/50">
          Cancelar
        </button>
      </div>
    </div>
  );
}
