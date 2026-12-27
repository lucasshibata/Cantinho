"use client";

import { StillDie, useDiceThrow } from "@party-games/dice";
import { DungeonStyles, RollingDie } from "@party-games/game-dungeon-brawl/anim";
import { DieView } from "@party-games/game-rei-das-lendas/die-view";
import { DICE_SKIN as LEGENDS } from "@party-games/game-rei-das-lendas/dice-skin";
import { DICE_SKIN as VENTANIA } from "@party-games/game-ventania/dice-skin";
import { BigButton } from "@party-games/ui";
import { useState } from "react";

const GAMES = [
  { name: "Rei das Lendas", skin: LEGENDS, count: 6 },
  { name: "Ventania", skin: VENTANIA, count: 2 },
] as const;

function Tray({ game }: { game: (typeof GAMES)[number] }) {
  const { skin, count } = game;
  const [roll, setRoll] = useState<{ key: number; faces: string[] }>({
    key: 0,
    faces: skin.faces.slice(0, count).map((face) => face.id),
  });
  const { trayRef, flying } = useDiceThrow({
    rollKey: roll.key,
    dice: roll.faces.map((face, slot) => ({ slot, face })),
    skin,
  });
  const throwAll = () =>
    setRoll(({ key }) => ({
      key: key + 1,
      faces: Array.from(
        { length: count },
        () => skin.faces[Math.floor(Math.random() * 6)]?.id ?? "1",
      ),
    }));
  return (
    <section className="flex flex-col items-center gap-4">
      <h2 className="text-3xl">{game.name}</h2>
      <div ref={trayRef} className="flex gap-3 text-[length:min(5rem,13vw)]">
        {roll.faces.map((face, slot) =>
          skin === LEGENDS ? (
            <DieView
              key={slot}
              face={face as Parameters<typeof DieView>[0]["face"]}
              slot={slot}
              hidden={flying}
              size="min(5rem, 13vw)"
            />
          ) : (
            <StillDie key={slot} skin={skin} face={face} slot={slot} hidden={flying} />
          ),
        )}
      </div>
      <BigButton block={false} disabled={flying} onClick={throwAll}>
        Rolar
      </BigButton>
    </section>
  );
}

/** The component of the game itself: it throws when it mounts. */
function DungeonTray() {
  const [roll, setRoll] = useState({ key: 0, die: 1 });
  return (
    <section className="flex flex-col items-center gap-4">
      <DungeonStyles />
      <h2 className="text-3xl">Masmorra do Rolê</h2>
      <RollingDie
        key={roll.key}
        die={roll.die}
        className="inline-flex h-[1em] items-center gap-3 text-[length:min(5rem,13vw)]"
      >
        <span className="text-2xl">Tirou {roll.die}</span>
      </RollingDie>
      <BigButton
        block={false}
        onClick={() =>
          setRoll(({ key }) => ({ key: key + 1, die: 1 + Math.floor(Math.random() * 6) }))
        }
      >
        Rolar
      </BigButton>
    </section>
  );
}

export function DicePlayground() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-evenly gap-6 p-4 text-white">
      {GAMES.map((game) => (
        <Tray key={game.name} game={game} />
      ))}
      <DungeonTray />
    </main>
  );
}
