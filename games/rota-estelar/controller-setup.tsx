import type { PublicPlayer } from "@party-games/protocol";
import { BigButton, Icon, cn } from "@party-games/ui";
import { ShipArt } from "./ship";
import { OPTIONS } from "./text";
import { THEME } from "./theme";
import type { Input, PlayerView } from "./types";

/** The VIP marks the optional rules; the other phones follow the choices. */
export function Setup({ view, me, sendInput }: { view: PlayerView; me: PublicPlayer; sendInput: (input: Input) => void }) {
  const mine = view.seats.find((s) => s.playerId === me.id);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-1">
      {mine && (
        <p className="flex items-center justify-center gap-3 text-2xl">
          <ShipArt position={mine.position} className="size-14" />
          <span style={{ color: THEME[mine.position].light }}>Você pilota: {THEME[mine.position].ship}</span>
        </p>
      )}
      <h2 className="text-center text-2xl leading-tight">
        {view.canConfigure ? "Marque as regras que vão valer" : "O VIP está escolhendo as regras…"}
      </h2>
      <ul className="flex flex-col gap-2">
        {OPTIONS.map(({ key, label, hint }) => {
          const on = view.options[key];
          return (
            <li key={key}>
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                disabled={!view.canConfigure}
                onClick={() => sendInput({ type: "set_options", options: { [key]: !on } })}
                className={cn(
                  "flex w-full touch-manipulation items-center gap-3 rounded-2xl px-3 py-2 text-left ring-2",
                  on ? "bg-emerald-700 ring-white/60" : "bg-ink-3 ring-white/30",
                )}
              >
                <span
                  aria-hidden
                  className={cn("grid size-8 shrink-0 place-items-center rounded-lg border-4 border-white text-2xl", on && "bg-white text-emerald-700")}
                >
                  {on && <Icon name="check" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-xl leading-tight">{label}</span>
                  <span className="block text-base leading-tight text-white/90">{hint}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {view.canConfigure && (
        <div className="mt-auto pb-2">
          <BigButton onClick={() => sendInput({ type: "start" })}>Começar</BigButton>
        </div>
      )}
    </div>
  );
}
