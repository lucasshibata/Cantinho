import { frame } from "./art";
import type { Confirmation } from "./controller-logic";

/** In-page confirmation, in the middle of the screen: a double tap below never lands on "yes". */
export function ConfirmDialog({ text, onConfirm, onCancel }: { text: Confirmation; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid touch-manipulation place-items-center bg-ink/90 p-4">
      <div role="alertdialog" aria-label={text.title} className="flex w-full max-w-xs flex-col gap-3 p-6 text-center" style={frame("panel", "26px")}>
        <p className="text-3xl leading-tight text-pop-yellow">{text.title}</p>
        <p className="text-xl leading-tight">{text.body}</p>
        <button type="button" onClick={onConfirm} className="min-h-14 px-3 text-2xl" style={frame("red")}>
          {text.confirm}
        </button>
        <button type="button" onClick={onCancel} className="min-h-14 px-3 text-2xl" style={frame("dark")}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
