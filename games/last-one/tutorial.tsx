"use client";

import { Actor, CastFace, Finger, Icon, Phone, Tag, cn, type CastId, type GameTutorial } from "@party-games/ui";
import { CardView } from "./card-view";
import { HAND_SIZE, LAST_PENALTY, LAST_WINDOW_MS } from "./constants";
import { SOUNDS } from "./sounds";
import { COLOR_THEME, ColorShape } from "./theme";
import { COLORS, type Card, type Color } from "./types";

/* Tutorial shown before the match (see packages/ui/src/tutorial/README.md). */

const num = (color: Color, value: number): Card => ({ id: `${color}-${value}-0`, kind: "number", color, value });
const act = (color: Color, kind: "skip" | "reverse" | "draw2"): Card => ({ id: `${color}-${kind}-0`, kind, color, value: null });
const wild = (kind: "wild" | "wild4"): Card => ({ id: `${kind}-0`, kind, color: null, value: null });

interface StageProps {
  beat: number;
}

function PhoneButton({ tone, pressed, children }: { tone: "yellow" | "rose"; pressed: boolean; children: string }) {
  return (
    <span
      className={cn(
        "block rounded-[0.5em] px-[0.6em] py-[0.35em] text-[2.6em] font-black leading-none transition-transform duration-200",
        tone === "yellow" ? "bg-pop-yellow text-ink" : "bg-rose-600 text-white",
        pressed && "scale-90 brightness-125",
      )}
    >
      {children}
    </span>
  );
}

/** Coral 5 on the table; coral 8 goes by color, then teal 8 by number. */
function MatchStage({ beat }: StageProps) {
  const first = beat >= 2;
  const second = beat >= 4;
  return (
    <>
      <Actor x={50} y={32}>
        <CardView card={num("coral", 5)} width="13cqw" />
      </Actor>
      <Actor x={first ? 50 : 36} y={first ? 32 : 78} rotate={first ? 4 : 0} scale={beat === 1 ? 1.12 : 1} z={2}>
        <CardView card={num("coral", 8)} width="13cqw" />
      </Actor>
      <Actor x={50} y={second ? 32 : 78} rotate={second ? -4 : 0} scale={beat === 3 ? 1.12 : 1} z={3}>
        <CardView card={num("teal", 8)} width="13cqw" />
      </Actor>
      <Actor x={64} y={78} opacity={0.45}>
        <CardView card={num("violet", 2)} width="13cqw" />
      </Actor>
      <Actor x={76} y={32} show={beat === 2} ease="pop" className="text-[1.8em]">
        <Tag>
          <ColorShape color="coral" /> Mesma cor
        </Tag>
      </Actor>
      <Actor x={76} y={32} show={second} ease="pop" className="text-[1.8em]">
        <Tag>Mesmo número</Tag>
      </Actor>
    </>
  );
}

/** Nothing matches: draw one, and it can be played. */
function DrawStage({ beat }: StageProps) {
  const drawn = beat >= 2;
  const played = beat >= 3;
  return (
    <>
      <Actor x={34} y={32}>
        <CardView card={null} width="13cqw" />
      </Actor>
      <Actor x={56} y={32}>
        <CardView card={num("amber", 3)} width="13cqw" />
      </Actor>
      <Actor x={36} y={78} opacity={0.45}>
        <CardView card={num("violet", 7)} width="13cqw" />
      </Actor>
      <Actor x={50} y={78} opacity={0.45}>
        <CardView card={num("teal", 1)} width="13cqw" />
      </Actor>
      <Actor x={played ? 56 : drawn ? 64 : 34} y={played ? 32 : drawn ? 78 : 32} show={drawn} rotate={played ? 4 : 0} z={3}>
        <CardView card={num("amber", 6)} width="13cqw" />
      </Actor>
      <Finger x={34} y={36} down={beat === 1} show={beat <= 1} size={8} />
      <Actor x={82} y={32} show={beat === 2} ease="pop" className="text-[1.8em]">
        <Tag>Serviu!</Tag>
      </Actor>
      <Actor x={80} y={32} show={played} ease="pop" className="text-[1.8em]">
        <Tag>Jogue ou passe</Tag>
      </Actor>
    </>
  );
}

const ACTIONS: readonly { card: Card; text: string }[] = [
  { card: act("coral", "skip"), text: "Pula o próximo" },
  { card: act("teal", "reverse"), text: "Inverte o sentido" },
  { card: act("violet", "draw2"), text: "Próximo compra 2" },
];

function ActionsStage({ beat }: StageProps) {
  return (
    <>
      {ACTIONS.map(({ card, text }, i) => (
        <Actor key={card.id} x={20 + i * 30} y={beat > i ? 46 : -40} scale={beat === i + 1 ? 1.12 : 1} ease="pop">
          <div className="flex flex-col items-center gap-[2cqw]">
            <CardView card={card} width="17cqw" />
            <span className="text-[1.7em] font-black">{text}</span>
          </div>
        </Actor>
      ))}
    </>
  );
}

function WildStage({ beat }: StageProps) {
  const chosen = beat >= 2;
  const four = beat >= 3;
  return (
    <>
      <Actor x={four ? 26 : 50} y={44} ease="pop">
        <CardView card={wild("wild")} width="17cqw" chosen={chosen ? "teal" : undefined} />
      </Actor>
      {COLORS.map((color, i) => (
        <Actor key={color} x={32 + i * 12} y={85} show={beat === 1 || beat === 2} scale={chosen && color === "teal" ? 1.35 : 1}>
          <span
            className="grid place-items-center rounded-[1cqw] p-[1cqw] text-[2em] leading-none"
            style={{ background: COLOR_THEME[color].fill, color: COLOR_THEME[color].ink }}
          >
            <ColorShape color={color} />
          </span>
        </Actor>
      ))}
      <Actor x={four ? 66 : 130} y={44}>
        <CardView card={wild("wild4")} width="17cqw" />
      </Actor>
      <Actor x={26} y={85} show={four} className="text-[1.6em] font-black">
        Vale sempre
      </Actor>
      <Actor x={66} y={85} show={four} className="text-[1.6em] font-black">
        Só sem a cor ativa na mão
      </Actor>
    </>
  );
}

/** Two phones: Ana says it in time; Beto forgets and Ana catches him. */
function LastStage({ beat }: StageProps) {
  const seat = (who: CastId, x: number) => (
    <Actor x={x} y={50}>
      <Phone width={25} active={(who === "ana") === beat < 3}>
        <Actor x={50} y={14}>
          <CastFace who={who} size={26} />
        </Actor>
        <Actor x={50} y={47}>
          <CardView card={who === "ana" ? num("coral", 4) : num("violet", 9)} width="42cqw" />
        </Actor>
        <Actor x={50} y={86}>
          <PhoneButton tone={who === "ana" && beat >= 3 ? "rose" : "yellow"} pressed={who === "ana" && (beat === 1 || beat === 4)}>
            {who === "ana" && beat >= 3 ? "Esqueceu!" : "Last!"}
          </PhoneButton>
        </Actor>
        {who === "ana" && <Finger x={52} y={88} down={beat === 1 || beat === 4} show={beat !== 2} size={28} />}
      </Phone>
    </Actor>
  );
  return (
    <>
      {seat("ana", 26)}
      {seat("beto", 62)}
      <Actor x={44} y={26} show={beat === 2} ease="pop" className="text-[2em]">
        <Tag tone="good">Avisou!</Tag>
      </Actor>
      <Actor x={84} y={34} show={beat >= 3} ease="pop" className="text-[1.8em]">
        <Tag tone="dark">Não avisou…</Tag>
      </Actor>
      <Actor x={84} y={58} show={beat >= 4} delay={400} ease="pop" className="text-[2.6em]">
        <Tag tone="bad">+{LAST_PENALTY} cartas</Tag>
      </Actor>
    </>
  );
}

const tutorial: GameTutorial = {
  goal: `Todos começam com ${HAND_SIZE} cartas. Vence quem ficar sem nenhuma primeiro.`,
  scenes: [
    {
      id: "match",
      title: "Cor, número ou símbolo",
      caption: "Na sua vez, jogue uma carta que combine com a da mesa.",
      beats: [0, 1200, 2100, 3900, 4800],
      durationMs: 8000,
      Stage: MatchStage,
      sounds: [
        { beat: 2, sound: { ...SOUNDS.card, delay: 0.45 } },
        { beat: 4, sound: { ...SOUNDS.card, delay: 0.45 } },
      ],
    },
    {
      id: "draw",
      title: "Não tem? Compre",
      caption: "Se a carta comprada servir, você pode jogar só ela, ou passar.",
      beats: [0, 1200, 1900, 3900],
      durationMs: 7500,
      Stage: DrawStage,
      sounds: [
        { beat: 2, sound: SOUNDS.draw },
        { beat: 3, sound: { ...SOUNDS.card, delay: 0.45 } },
      ],
    },
    {
      id: "actions",
      title: "Cartas de ação",
      caption: "Quem recebe o +2 também perde a vez. Com 2 jogadores, Inverter funciona como Pular.",
      beats: [0, 500, 2300, 4100],
      durationMs: 8500,
      Stage: ActionsStage,
      sounds: [
        { beat: 1, sound: SOUNDS.skip },
        { beat: 2, sound: SOUNDS.reverse },
        { beat: 3, sound: SOUNDS.draw2 },
      ],
    },
    {
      id: "wild",
      title: "Coringas",
      caption: "Você escolhe a nova cor. O +4 ainda faz o próximo comprar 4 e perder a vez.",
      beats: [0, 900, 2500, 4300],
      durationMs: 8500,
      Stage: WildStage,
      sounds: [
        { beat: 2, sound: SOUNDS.wild },
        { beat: 3, sound: SOUNDS.wild4 },
      ],
    },
    {
      id: "last",
      title: "Falta 1? Avise: Last!",
      caption: `Você tem ${LAST_WINDOW_MS / 1000} segundos depois de ficar com 1 carta. Se alguém denunciar antes, compra ${LAST_PENALTY}.`,
      beats: [0, 1300, 2100, 4000, 5600],
      durationMs: 9500,
      Stage: LastStage,
      sounds: [
        { beat: 2, sound: SOUNDS.called },
        { beat: 4, sound: SOUNDS.denounced },
      ],
    },
  ],
  controls: [
    { icon: <Icon name="hand" />, label: "Toque na carta e em Jogar", detail: "As cartas que servem ficam com a borda amarela." },
    { icon: <Icon name="layers" />, label: "Toque em Comprar", detail: "Quando nada serve, ou quando você preferir." },
    { icon: <Icon name="bell" />, label: "Toque em Last!", detail: "Na sua vez, com 2 cartas, ou logo depois de ficar com 1." },
    { icon: <Icon name="alert" />, label: "Toque em Esqueceu!", detail: "Quando alguém ficar com 1 carta sem avisar. Errar não custa nada." },
  ],
};

export default tutorial;
