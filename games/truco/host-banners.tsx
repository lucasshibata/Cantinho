import { Icon, cn } from "@party-games/ui";
import { useCallback, useEffect, useState } from "react";
import { RAISE_LABEL, VARIANT_RULES } from "./constants";
import { useCountdown, useTransients } from "./host-hooks";
import { TEAM_THEME } from "./host-theme";
import { handReasonText, teamName, tentos } from "./text";
import type { GameEvent, HostView, Pending, Team } from "./types";

/** The raise stays huge for a moment, then shrinks so the cards can be seen again. */
const SLAM_MS = 2_600;
const FLASH_MS = 1_900;

const MIDDLE = "absolute inset-x-0 top-1/2 z-40 flex -translate-y-1/2 justify-center";

const nameIn = (view: HostView, id: string) =>
  view.seats.find((s) => s.playerId === id)?.name ?? "Alguém";

function useHuge(key: string): boolean {
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setDone(key), SLAM_MS);
    return () => clearTimeout(timer);
  }, [key]);
  return done !== key;
}

function RaiseBanner({ view, pending }: { view: HostView; pending: Pending }) {
  const huge = useHuge(`${view.hand}-${pending.value}`);
  const theme = TEAM_THEME[pending.byTeam];
  return (
    <div className={MIDDLE} role="alert">
      <div
        key={pending.value}
        className={cn(
          "tr-slam w-[46em] rounded-[1.5em] border-[0.4em] border-white text-center transition-all duration-500",
          huge ? "py-[1.5em]" : "py-[0.3em]",
        )}
        style={{ background: theme.fill }}
      >
        <div
          className={cn(
            "title-pop transition-all duration-500",
            huge ? "text-[7em]" : "text-[3.5em]",
          )}
        >
          {RAISE_LABEL[pending.raise]}
        </div>
        <div className="truncate px-[0.5em] text-[1.8em]">
          {nameIn(view, pending.byId)} ({teamName(pending.byTeam)}) pediu · vale {pending.value}
        </div>
        <div className="truncate px-[0.5em] text-[1.8em] text-pop-yellow">
          {nameIn(view, pending.responderId)} responde
        </div>
      </div>
    </div>
  );
}

function DecisionBanner({ view }: { view: HostView }) {
  const rules = VARIANT_RULES[view.options.variant];
  const team: Team =
    view.seats.find((s) => s.playerId === view.actingId)?.team ??
    (view.points[0] >= rules.specialAt ? 0 : 1);
  return (
    <div className={MIDDLE} role="status">
      <div
        className="tr-slam w-[40em] rounded-[1.5em] border-[0.4em] border-white py-[1em] text-center"
        style={{ background: TEAM_THEME[team].fill }}
      >
        <div className="title-pop text-[3.5em]">{rules.specialLabel}</div>
        <div className="text-[2em]">O {teamName(team)} está olhando as cartas…</div>
        <div className="text-[2em] text-pop-yellow">
          Joga valendo {rules.specialValue} ou corre e entrega {rules.specialRun}
        </div>
      </div>
    </div>
  );
}

function HandEndBanner({ view }: { view: HostView }) {
  const { result } = view;
  if (!result) return null;
  const { winnerTeam, points } = result;
  return (
    <div className={MIDDLE} role="status">
      {/* Waits a moment: the last card is seen first. */}
      <div
        className="tr-rise w-[38em] rounded-[1.5em] border-[0.4em] border-white bg-ink-2 py-[1.2em] text-center"
        style={{
          animationDelay: "1.1s",
          ...(winnerTeam !== null && { background: TEAM_THEME[winnerTeam].fill }),
        }}
      >
        <div className="text-[4em]">
          {winnerTeam === null ? "Ninguém pontua" : `${teamName(winnerTeam)} leva!`}
        </div>
        {winnerTeam !== null && <div className="text-[3em] text-pop-yellow">+{tentos(points)}</div>}
        <div className="text-[1.8em]">{handReasonText(result, view.options.variant)}</div>
      </div>
    </div>
  );
}

/** Answer to a raise or to the 11/10 hand, for a moment. */
function AnswerFlash({ view }: { view: HostView }) {
  const pick = useCallback((event: GameEvent) => {
    const slot = "answer";
    if (event.type === "accepted" || event.type === "eleven_play") {
      return {
        slot,
        value: {
          playerId: event.playerId,
          word: event.type === "accepted" ? "Aceitou!" : "Vai jogar!",
          good: true,
        },
      };
    }
    if (event.type === "ran" || event.type === "eleven_run") {
      return { slot, value: { playerId: event.playerId, word: "Correu!", good: false } };
    }
    return null;
  }, []);
  const flash = useTransients(view.log, pick, FLASH_MS).get("answer");
  // The result of the hand already says that somebody ran.
  if (!flash || view.pending || view.phase === "hand_end" || view.phase === "final") return null;
  return (
    <div className={cn(MIDDLE, "pointer-events-none")} role="status">
      <div
        key={flash.key}
        className={cn(
          "tr-slam rounded-[1.5em] border-[0.4em] border-white px-[2em] py-[0.5em] text-center",
          flash.value.good ? "bg-emerald-700" : "bg-rose-700",
        )}
      >
        <div className="title-pop text-[3.5em]">{flash.value.word}</div>
        <div className="max-w-[20em] truncate text-[1.8em]">
          {nameIn(view, flash.value.playerId)}
        </div>
      </div>
    </div>
  );
}

function AbsentBanner({ absent }: { absent: NonNullable<HostView["absent"]> }) {
  const left = useCountdown(absent.inMs, absent.playerId) ?? 0;
  const seconds = Math.ceil(left / 1000);
  return (
    <div
      className="rounded-[1.5em] bg-amber-300 px-[1em] py-[0.4em] text-center text-ink"
      role="status"
    >
      <span className="text-[1.6em]">
        <Icon name={seconds > 0 ? "hourglass" : "robot"} />{" "}
        {seconds > 0
          ? `Esperando ${absent.name} voltar… ${seconds}`
          : `Robô jogando por ${absent.name}`}
      </span>
    </div>
  );
}

/** Everything drawn over the table. */
export function Banners({ view, ribbon }: { view: HostView; ribbon: string | null }) {
  return (
    <>
      {/* The corners beside the top seat are always free. */}
      {ribbon && (
        <div className="absolute left-0 top-0 z-30 w-[18em] animate-pop-in rounded-[1.5em] bg-rose-600 px-[1em] py-[0.4em] text-center">
          <div className="text-[1.5em]">{ribbon}</div>
        </div>
      )}
      {view.absent && (
        <div className="absolute right-0 top-0 z-30 w-[18em]">
          <AbsentBanner absent={view.absent} />
        </div>
      )}
      {view.pending && <RaiseBanner view={view} pending={view.pending} />}
      {view.phase === "decision" && <DecisionBanner view={view} />}
      {view.phase === "hand_end" && <HandEndBanner view={view} />}
      <AnswerFlash view={view} />
      {view.paused && (
        <div
          className="absolute inset-0 z-50 grid place-items-center rounded-[2em] bg-black/75"
          role="status"
        >
          <div className="text-center">
            <Icon name="hourglass" className="text-[5em]" />
            <div className="text-[3em]">Jogo pausado</div>
            <div className="text-[1.8em]">Segura o copo que a gente já volta</div>
          </div>
        </div>
      )}
    </>
  );
}
