"use client";

import { DICE_THROW_MS } from "@party-games/dice";
import type { HostViewProps } from "@party-games/game-sdk";
import { cn, useLoopClip } from "@party-games/ui";
import { useEffect, useRef, useState } from "react";
import { usePreloadArt } from "./art";
import { CardBack } from "./cards";
import { CARD_SHOW_MS } from "./constants";
import { CardDraws } from "./host-draw";
import { Final } from "./host-final";
import { arrivalCards, beforeCards, beforeRooms, enqueue, isCardDraw, noticeDuration } from "./host-logic";
import { Notice } from "./host-notice";
import { Determination } from "./host-determination";
import { SidePanel } from "./host-panel";
import { Order } from "./host-order";
import { Setup } from "./host-setup";
import { layoutOf } from "./map";
import { isTall, MapView } from "./map-view";
import { tablePlate } from "./plates";
import type { HostView, Input, LogEntry } from "./types";
import { AMBIENCE, SOUNDS, burstSounds, soundsFor } from "./sounds";
import { useGameSounds } from "./use-game-sounds";
import { useLogFeed } from "./use-log-feed";

/** The card or the dice of the last action of the round are still shown when the horde begins. */
const staysInHorde = (e: LogEntry) => isCardDraw(e) || e.type === "attacked";

/** What an attack caused (falls, levels...) sounds after the dice land and the blow is heard. */
const AFTER_ATTACK_MS = DICE_THROW_MS + 700;

/** True from the moment an attack arrives until its dice land. Nothing is thrown again on mount. */
function useRollingAttack(view: HostView): boolean {
  const last = view.log.findLast((e) => e.type === "attacked")?.seq ?? 0;
  const [landed, setLanded] = useState(last);
  useEffect(() => {
    const timer = setTimeout(() => setLanded(last), DICE_THROW_MS);
    return () => clearTimeout(timer);
  }, [last]);
  return last > landed;
}

/** The last view from before the dice: the map and the panel don't tell the result while they fly. */
function useHeldView(view: HostView, held: boolean): HostView {
  const before = useRef(view);
  if (!held) before.current = view;
  return before.current;
}

/** What is being animated: the queue of notices and the events of the horde step. */
function useAnimations(view: HostView) {
  const [queue, setQueue] = useState<LogEntry[]>([]);
  const [horde, setHorde] = useState<{ stepSeq: number; events: LogEntry[] }>({
    stepSeq: -1,
    events: [],
  });
  const [arrived, setArrived] = useState({ stepSeq: -1, index: 0 });
  const play = useGameSounds();

  useLogFeed(view.log, (fresh) => {
    const inHorde = view.phase === "horde";
    if (inHorde)
      setHorde((current) => ({
        stepSeq: view.stepSeq,
        events: current.stepSeq === view.stepSeq ? [...current.events, ...fresh] : fresh,
      }));
    setQueue((current) => enqueue(current, inHorde ? fresh.filter(staysInHorde) : fresh));
    // Attacks and cards sound when they show up; the others at once, each kind of sound once.
    // The final screen does not wait for the dice.
    const attacked = view.phase !== "final" && fresh.some((e) => e.type === "attacked");
    for (const clips of burstSounds(fresh)) play(clips, attacked ? AFTER_ATTACK_MS : 0);
  });

  const playing = view.phase === "survivors" || view.phase === "horde";
  const head = playing ? (queue[0] ?? null) : null;
  // In the horde only cards and dice survive; outside of the match, nothing.
  useEffect(() => {
    if (view.phase === "horde") setQueue((current) => current.filter(staysInHorde));
    else if (view.phase !== "survivors") setQueue([]);
  }, [view.phase]);

  const waiting = queue.length;
  const headSeq = head?.seq;
  useEffect(() => {
    if (!head) return;
    const rolled = head.type === "attacked";
    if (rolled) play([SOUNDS.dice]);
    if (rolled || isCardDraw(head)) play(soundsFor(head), rolled ? DICE_THROW_MS : 0);
    const timer = setTimeout(
      () => setQueue((current) => current.slice(1)),
      noticeDuration(head, waiting - 1),
    );
    return () => clearTimeout(timer);
    // Only a new head restarts the timer: what arrives behind it must not.
  }, [headSeq]);

  const events = view.phase === "horde" && horde.stepSeq === view.stepSeq ? horde.events : [];

  // The cards of the groups, one at a time; the last one stays until the step ends.
  const cards = arrivalCards(events);
  const index = arrived.stepSeq === view.stepSeq ? arrived.index : 0;
  const arrival = cards[index] ?? null;
  useEffect(() => {
    if (!arrival) return;
    play(soundsFor(arrival));
    if (index >= cards.length - 1) return;
    const timer = setTimeout(
      () => setArrived({ stepSeq: view.stepSeq, index: index + 1 }),
      CARD_SHOW_MS,
    );
    return () => clearTimeout(timer);
  }, [arrival?.seq]);

  return {
    notice: head,
    horde: events,
    arrival,
    arrivalCount: { index, total: cards.length },
    waiting: cards.slice(index + 1),
    // In the horde the zombies walk: everybody has to be on the map.
    rooms: view.phase === "survivors" ? queue.slice(1) : [],
  };
}

const PILES = [
  { pile: "items", label: "Itens" },
  { pile: "zombies", label: "Zumbis" },
] as const;

/** The two piles, with what is left in each. `beside`: one over the other, to leave the height to the map. */
function Piles({ decks, beside }: { decks: HostView["decks"]; beside: boolean }) {
  return (
    <ul className={cn("flex shrink-0 justify-center gap-[1.5rem]", beside && "flex-col")}>
      {PILES.map(({ pile, label }) => (
        <li
          key={pile}
          className="flex items-center gap-[0.6rem] rounded-2xl bg-ink/85 px-[0.8rem] py-[0.3rem]"
        >
          <CardBack pile={pile} width="3.8rem" />
          <p className="text-[1.3rem] leading-none">
            <span className="block text-[2.2rem] tabular-nums text-pop-yellow">{decks[pile]}</span>
            {label}
          </p>
        </li>
      ))}
    </ul>
  );
}

export default function UltimaSireneHost({
  view,
  players,
  sendInput,
}: HostViewProps<HostView, Input>) {
  usePreloadArt("tv");
  const { notice, horde, arrival, arrivalCount, waiting, rooms } = useAnimations(view);
  useLoopClip(AMBIENCE, view.phase !== "setup" && view.phase !== "final");

  const rolling = useRollingAttack(view);
  const held = useHeldView(view, rolling);

  if (view.phase === "setup") return <Setup view={view} players={players} sendInput={sendInput} />;
  if (view.phase === "order") return <Order view={view} players={players} />;
  if (view.phase === "final") return <Final view={view} players={players} />;

  const seen = beforeRooms(beforeCards(held, waiting), rooms);
  const tall = isTall(layoutOf(view));
  return (
    <div className="flex h-[calc(100dvh-9.25rem)] min-h-0 items-stretch gap-[1rem] text-white">
      <div className="relative flex min-w-0 flex-1 flex-col gap-[0.4rem]">
        <div
          className={cn("flex min-h-0 flex-1 gap-[0.4rem]", tall ? "flex-row-reverse" : "flex-col")}
          style={tablePlate()}
        >
          <MapView
            view={seen}
            players={players}
            horde={rolling ? [] : horde}
            shown={[notice, arrival].filter((e) => e !== null)}
          />
          <Piles decks={view.decks} beside={tall} />
        </div>
        {notice && !isCardDraw(notice) && <Notice notice={notice} players={players} />}
        <CardDraws
          draw={notice && isCardDraw(notice) ? notice : null}
          arrival={arrival}
          arrivalCount={arrivalCount}
          entrances={view.entrances}
          players={players}
        />
        {view.determination && <Determination view={view} players={players} />}
      </div>
      <SidePanel view={seen} players={players} />
    </div>
  );
}
