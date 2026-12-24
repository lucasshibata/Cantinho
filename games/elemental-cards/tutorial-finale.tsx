"use client";

import { Actor, CAST, CastFace, Icon, Tag, cn, type TutorialStageProps } from "@party-games/ui";
import { ATTACK_ART } from "./attack-stage";
import { HIGH_CARD_VALUE, TOTAL_ROUNDS, makeCard } from "./rules";
import { TutorialCard } from "./tutorial-card";

/* Scenes 4 (special attacks) and 5 (rounds) of the tutorial. */

export const CHARGE_BEATS = [0, 900, 2100, 3300, 4600] as const;

/** One frame of an art strip (`frames` side by side), `width` in cqw. */
function Frame({
  src,
  frames,
  frame,
  width,
  aspect,
}: {
  src: string;
  frames: number;
  frame: number;
  width: number;
  aspect: number;
}) {
  return (
    <div
      style={{
        width: `${width}cqw`,
        aspectRatio: aspect,
        backgroundImage: `url(${src})`,
        backgroundSize: `${frames * 100}% 100%`,
        backgroundPosition: `${frames > 1 ? (frame / (frames - 1)) * 100 : 0}% 0`,
        backgroundRepeat: "no-repeat",
      }}
    />
  );
}

const SPECIALS = [
  { card: makeCard("fire", 11), title: "Erupção!", x: 19 },
  { card: makeCard("water", 10), title: "Tsunami!", x: 50 },
  { card: makeCard("ice", 12), title: "Nevasca!", x: 81 },
] as const;

/** Strong cards glow and, when they win, play the special attack of their element. */
export function ChargeStage({ beat }: TutorialStageProps) {
  const [fire, water, ice] = SPECIALS;
  return (
    <>
      {SPECIALS.map(({ card, x }, i) => (
        <Actor key={card.id} x={x} y={50} scale={beat === i + 1 ? 1.1 : 1} delay={i * 120} ease="pop">
          <TutorialCard card={card} width={17} />
        </Actor>
      ))}
      <Actor x={fire.x - 6} y={beat >= 1 ? 27 : -20} rotate={55} show={beat >= 1} z={2}>
        <Frame src={ATTACK_ART.fireball} frames={4} frame={0} width={17} aspect={600 / 312} />
      </Actor>
      <Actor x={beat >= 2 ? water.x : water.x - 14} y={70} show={beat >= 2} ms={800} z={2}>
        <Frame src={ATTACK_ART.wave} frames={3} frame={1} width={24} aspect={900 / 606} />
      </Actor>
      <Actor x={ice.x} y={50} show={beat >= 3} scale={beat >= 3 ? 1 : 1.5} ease="pop" z={2}>
        <img src={ATTACK_ART.iceBlock} alt="" draggable={false} className="block" style={{ width: "22cqw" }} />
      </Actor>
      {SPECIALS.map(({ title, x }, i) => (
        <Actor key={title} x={x} y={12} show={beat >= i + 1} ease="pop" z={3}>
          <span className="whitespace-nowrap text-[2.6em] font-black text-pop-yellow">{title}</span>
        </Actor>
      ))}
      <Actor x={50} y={89} show={beat >= 4} ease="pop" z={4}>
        <Tag className="text-[1.6em]">
          <Icon name="zap" /> Só quando a carta de {HIGH_CARD_VALUE}+ vence
        </Tag>
      </Actor>
    </>
  );
}

/** Winner of each pretend round. */
const ROUND_WINNERS = (["ana", "beto", "ana", "beto", "ana"] as const).slice(0, TOTAL_ROUNDS);
const slotX = (i: number) => 50 + (i - (ROUND_WINNERS.length - 1) / 2) * 13;

export const ROUNDS_BEATS = [0, ...ROUND_WINNERS.map((_, i) => 700 + i * 650), 4400];

/** Round by round, then whoever won more takes the duel. */
export function RoundsStage({ beat }: TutorialStageProps) {
  const done = beat > ROUND_WINNERS.length;
  const played = ROUND_WINNERS.slice(0, beat);
  return (
    <>
      {(["ana", "beto"] as const).map((who) => {
        const x = who === "ana" ? 28 : 72;
        return (
          <Actor
            key={who}
            x={x}
            y={32}
            scale={done && who === "ana" ? 1.2 : 1}
            opacity={done && who !== "ana" ? 0.45 : 1}
            ease="pop"
          >
            <div className="flex items-center gap-[1em]">
              <CastFace who={who} size={13} showName className="text-[1.4em]" />
              <span className="text-[5em] font-black tabular-nums leading-none">
                {played.filter((winner) => winner === who).length}
              </span>
            </div>
          </Actor>
        );
      })}
      <Actor x={23} y={7} show={done} ease="pop" z={2}>
        <span className="text-[4em] leading-none text-pop-yellow">
          <Icon name="crown" />
        </span>
      </Actor>
      {ROUND_WINNERS.map((winner, i) => {
        const filled = beat > i;
        return (
          <Actor key={i} x={slotX(i)} y={65}>
            <div
              className={cn(
                "grid place-items-center rounded-full ring-[0.3cqw]",
                filled ? "ring-transparent" : "bg-ink ring-white/40",
              )}
              style={{ width: "10cqw", height: "10cqw" }}
            >
              <div
                className={cn("transition-transform duration-300", filled ? "scale-100" : "scale-0")}
              >
                <CastFace who={winner} size={10} />
              </div>
            </div>
          </Actor>
        );
      })}
      <Actor x={50} y={80} show={!done}>
        <span className="text-[1.5em] font-extrabold">Vencedor de cada rodada</span>
      </Actor>
      <Actor x={50} y={87} show={done} ease="pop">
        <Tag tone="good" className="text-[2em]">
          <Icon name="trophy" /> {CAST.ana.name} vence o duelo!
        </Tag>
      </Actor>
    </>
  );
}
