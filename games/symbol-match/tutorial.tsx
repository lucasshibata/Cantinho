"use client";

import { Actor, CAST, Icon, Tag, type GameTutorial, type TutorialStageProps } from "@party-games/ui";
import { mascotArt } from "./art";
import { PENALTY_MS, PILE_SIZE } from "./rules";
import { FOUND_SOUNDS, SOUNDS } from "./sounds";
import { DeckCard, Felt, Owner, Pile, sharedSymbol, symbolName } from "./tutorial-parts";
import { TapStage, WrongStage } from "./tutorial-phone";

/*
 * Tutorial shown before the match (see packages/ui/src/tutorial). Each stage is a pure function of
 * `beat`; actors stay mounted and glide between beats. The phone scenes are in `tutorial-phone.tsx`.
 */

const BASE = 0;
const FIRST = 6;
const SECOND = 7;

/** Any two cards have exactly one drawing in common. */
function OneStage({ beat }: TutorialStageProps) {
  const swapped = beat >= 2;
  const ringed = beat === 1 || beat >= 3;
  const other = swapped ? SECOND : FIRST;
  const symbol = sharedSymbol(BASE, other);
  return (
    <>
      <Actor x={27} y={46}>
        <DeckCard id={BASE} width={36} ring={ringed ? symbol : undefined} />
      </Actor>
      <Actor x={73} y={swapped ? 135 : 46} show={!swapped}>
        <DeckCard id={FIRST} width={36} ring={beat === 1 ? sharedSymbol(BASE, FIRST) : undefined} />
      </Actor>
      <Actor x={73} y={swapped ? 46 : -35} show={swapped} ease="pop">
        <DeckCard id={SECOND} width={36} ring={beat >= 3 ? sharedSymbol(BASE, SECOND) : undefined} />
      </Actor>
      <Actor x={50} y={91} show={ringed} ease="pop" z={3}>
        <Tag className="text-[1.9em]">Só um igual: {symbolName(symbol)}!</Tag>
      </Actor>
    </>
  );
}

/** Who finds it first plays the card on the table and gets a smaller pile. */
function PlayStage({ beat }: TutorialStageProps) {
  const played = beat >= 2;
  const next = beat >= 3;
  const beto = 13;
  return (
    <>
      <Actor x={50} y={46}>
        <Felt width={34} height={34} />
      </Actor>
      <Actor x={50} y={9}>
        <span className="text-[1.5em] font-black uppercase tracking-widest text-emerald-200">
          Mesa
        </span>
      </Actor>
      <Actor x={50} y={47}>
        <DeckCard id={BASE} width={27} ring={beat === 1 ? sharedSymbol(BASE, FIRST) : undefined} />
      </Actor>

      <Actor x={played ? 50 : 16} y={played ? 47 : 42} scale={played ? 1.2 : 1} ms={800} z={3}>
        <DeckCard
          id={FIRST}
          width={22.5}
          ring={beat === 1 ? sharedSymbol(BASE, FIRST) : next ? sharedSymbol(FIRST, beto) : undefined}
        />
      </Actor>
      <Actor x={16} y={next ? 42 : 80} scale={next ? 1 : 0.3} show={next} ease="pop" z={2}>
        <DeckCard id={SECOND} width={22.5} />
      </Actor>
      <Actor x={84} y={42}>
        <DeckCard id={beto} width={22.5} ring={next ? sharedSymbol(FIRST, beto) : undefined} />
      </Actor>

      <Owner who="ana" x={16} y={10} />
      <Owner who="beto" x={84} y={10} />
      <Actor x={16} y={82}>
        <Pile count={played ? PILE_SIZE - 1 : PILE_SIZE} color={CAST.ana.color} width={10} />
      </Actor>
      <Actor x={84} y={82}>
        <Pile count={PILE_SIZE} color={CAST.beto.color} width={10} />
      </Actor>
      <Actor x={25} y={73} show={played} ease="pop" z={4}>
        <Tag tone="good" className="text-[2em]">
          −1
        </Tag>
      </Actor>
      <Actor x={50} y={91} show={played} ease="pop" z={4}>
        <Tag tone={next ? "yellow" : "good"} className="text-[1.6em]">
          {next ? "Agora procurem nesta carta" : "Ana achou primeiro!"}
        </Tag>
      </Actor>
    </>
  );
}

/** Cards Ana plays one after the other until the pile is empty. */
const RUN = [13, 7, 6] as const;

function WinStage({ beat }: TutorialStageProps) {
  const left = Math.max(0, RUN.length - beat);
  const done = beat >= RUN.length;
  return (
    <>
      <Actor x={50} y={46}>
        <Felt width={34} height={34} />
      </Actor>
      <Actor x={50} y={47}>
        <DeckCard id={BASE} width={27} />
      </Actor>
      {RUN.map((id, i) => {
        const gone = beat > i;
        return (
          <Actor
            key={id}
            x={gone ? 50 : 17}
            y={gone ? 47 : 72}
            scale={gone ? 1 : 0.3}
            show={gone}
            ms={700}
            z={2 + i}
          >
            <DeckCard id={id} width={27} />
          </Actor>
        );
      })}
      <Owner who="ana" x={17} y={48} />
      <Owner who="beto" x={83} y={48} />
      <Actor x={17} y={72} z={1}>
        <Pile count={left} color={CAST.ana.color} width={13} />
      </Actor>
      <Actor x={83} y={72} opacity={done ? 0.45 : 1}>
        <Pile count={4} color={CAST.beto.color} width={13} />
      </Actor>
      <Actor x={17} y={21} show={done} ease="pop" z={6}>
        <img src={mascotArt("campea")} alt="" draggable={false} className="block" style={{ width: "22cqw" }} />
      </Actor>
      <Actor x={50} y={90} show={done} ease="pop" z={7}>
        <Tag tone="good" className="text-[2em]">
          {CAST.ana.name} venceu!
        </Tag>
      </Actor>
    </>
  );
}

const tutorial: GameTutorial = {
  goal: "Seja o primeiro a jogar na mesa todas as cartas da sua pilha.",
  scenes: [
    {
      id: "one",
      title: "Sempre há um par",
      caption: "Duas cartas quaisquer têm um, e apenas um, desenho em comum.",
      beats: [0, 900, 2700, 3700],
      durationMs: 6500,
      Stage: OneStage,
      sounds: [
        { beat: 1, sound: FOUND_SOUNDS[0] },
        { beat: 3, sound: FOUND_SOUNDS[1] },
      ],
    },
    {
      id: "tap",
      title: "Ache e toque",
      caption: "Procure o desenho da sua carta que também está na mesa e toque nele.",
      beats: [0, 1200, 2500, 3400],
      durationMs: 6500,
      Stage: TapStage,
      sounds: [{ beat: 3, sound: FOUND_SOUNDS[0] }],
    },
    {
      id: "play",
      title: "Quem acha primeiro, joga",
      caption: "A sua carta vai para a mesa e a sua pilha diminui. Todos procuram de novo.",
      beats: [0, 800, 2000, 3900],
      durationMs: 7000,
      Stage: PlayStage,
      sounds: [{ beat: 2, sound: SOUNDS.card }],
    },
    {
      id: "wrong",
      title: "Errou? Espere",
      caption: "Um toque errado trava você por um instante. Pense antes de tocar!",
      beats: [0, 800, 1900, 2500, 4400],
      durationMs: 7000,
      Stage: WrongStage,
      sounds: [{ beat: 2, sound: SOUNDS.wrong }],
    },
    {
      id: "win",
      title: "Esvazie a pilha",
      caption: "Quem jogar a última carta primeiro vence a partida.",
      beats: [0, 900, 1900, 2900],
      durationMs: 6500,
      Stage: WinStage,
      sounds: [
        { beat: 1, sound: SOUNDS.card },
        { beat: 2, sound: SOUNDS.card },
        { beat: 3, sound: SOUNDS.win },
      ],
    },
  ],
  controls: [
    {
      icon: <Icon name="eye" />,
      label: "Compare com a mesa",
      detail: "Procure o desenho da sua carta que aparece também na carta do meio.",
    },
    {
      icon: <Icon name="hand" />,
      label: "Toque no desenho igual",
      detail: "Toque na sua carta, no celular. Se acertar, ela vai para a mesa.",
    },
    {
      icon: <Icon name="timer" />,
      label: "Não chute",
      detail: `Errar trava você por ${(PENALTY_MS / 1000).toLocaleString("pt-BR")} segundo.`,
    },
  ],
};

export default tutorial;
