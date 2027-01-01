import { Icon, cn } from "@party-games/ui";
import { useCallback, useEffect, useState } from "react";
import { ART, frame, mascotArt, teamFrame } from "./art";
import { RAISE_LABEL, VARIANT_RULES } from "./constants";
import { useCountdown, useTransients } from "./host-hooks";
import { Picture } from "./look";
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
  return (
    <div className={MIDDLE} role="alert">
      <div
        key={pending.value}
        className={cn(
          "tr-slam relative w-[46em] text-center transition-all duration-500",
          huge ? "py-[1.5em]" : "py-[0.3em]",
        )}
        style={teamFrame(pending.byTeam, "2em")}
      >
        <Picture
          src={mascotArt("grita")}
          className={cn("absolute bottom-full left-1/2 -translate-x-1/2 transition-all duration-500", huge ? "-mb-[2em] size-[17em]" : "-mb-[1em] size-[9em]")}
        />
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
        className="tr-slam w-[40em] py-[1em] text-center"
        style={teamFrame(team, "2em")}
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
        className="tr-rise w-[38em] py-[1.2em] text-center"
        style={{ animationDelay: "1.1s", ...(winnerTeam === null ? frame("board", "2em") : teamFrame(winnerTeam, "2em")) }}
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
        className="tr-slam px-[3em] py-[0.8em] text-center"
        style={frame(flash.value.good ? "green" : "red", "2.4em")}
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
      className="px-[1em] py-[0.5em] text-center text-ink"
      style={frame("yellow", "1.4em")}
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
        <div className="absolute left-0 top-0 z-30 w-[18em] animate-pop-in px-[1em] py-[0.5em] text-center" style={frame("red", "1.4em")}>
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
          <div className="px-[4em] py-[2em] text-center" style={frame("board", "2em")}>
            <Picture src={ART.hourglass} className="mx-auto h-[9em]" />
            <div className="text-[3em]">Jogo pausado</div>
            <div className="text-[1.8em]">Segura o copo que a gente já volta</div>
          </div>
        </div>
      )}
    </>
  );
}
