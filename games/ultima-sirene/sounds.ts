import type { LoopClip, SoundClip } from "@party-games/ui";
import type { EventId, ItemKind, WeaponKind } from "./constants";
import { hitCount } from "./host-logic";
import type { GameEvent } from "./types";

/*
 * Sounds of the TV and of the tutorial (`apps/web/public/ultima-sirene/sons/`), generated on
 * ElevenLabs. `volume` evens out the files, which came with very different levels, and `offset`
 * skips the silence at the start (both measured on the MP3s: changed a file, check the two).
 */

const url = (name: string) => `/ultima-sirene/sons/${name}.mp3`;

export const SOUNDS = {
  /** Siren of a new round. */
  round: { src: url("rodada"), volume: 0.4, offset: 0.1 },
  turn: { src: url("vez"), volume: 0.35, offset: 0.12 },
  /** The dice only hit the table 0.3 s into it, when the 3D ones do. */
  dice: { src: url("dados"), volume: 1.5, offset: 0.1 },
  level: { src: url("nivel"), volume: 0.4 },
  win: { src: url("vitoria"), volume: 0.32 },
  lose: { src: url("derrota"), volume: 0.35 },
  fist: { src: url("soco"), volume: 0.25 },
  /** Pipe and crowbar. */
  metal: { src: url("metal"), volume: 0.4 },
  knife: { src: url("faca"), volume: 0.5 },
  bat: { src: url("taco"), volume: 0.22 },
  axe: { src: url("machado"), volume: 0.4, offset: 0.05 },
  chainsaw: { src: url("motosserra"), volume: 0.75, offset: 0.25 },
  pistol: { src: url("pistola"), volume: 0.3 },
  shotgun: { src: url("espingarda"), volume: 0.7 },
  crossbow: { src: url("besta"), volume: 0.45 },
  rifle: { src: url("rifle"), volume: 0.55 },
  miss: { src: url("erro"), volume: 0.4 },
  molotov: { src: url("molotov"), volume: 0.2 },
  zombies: { src: url("zumbis"), volume: 0.32 },
  nobody: { src: url("ninguem"), volume: 0.3 },
  scream: { src: url("grito"), volume: 0.35 },
  colossus: { src: url("colosso"), volume: 0.2, offset: 0.2 },
  steps: { src: url("passos"), volume: 2.2 },
  bite: { src: url("mordida"), volume: 0.3 },
  zombieDies: { src: url("zumbi-cai"), volume: 0.28 },
  door: { src: url("porta"), volume: 0.5, offset: 0.05 },
  reinforce: { src: url("reforco"), volume: 0.4 },
  doorHit: { src: url("porta-batida"), volume: 0.45 },
  doorBreaks: { src: url("porta-quebra"), volume: 0.35 },
  search: { src: url("vasculhar"), volume: 0.85 },
  item: { src: url("pegar"), volume: 0.4, offset: 0.06 },
  heal: { src: url("curar"), volume: 1.7, offset: 0.15 },
  reload: { src: url("recarregar"), volume: 0.4 },
  alarm: { src: url("despertador"), volume: 0.8 },
  setTrap: { src: url("armar"), volume: 0.8 },
  trap: { src: url("armadilha"), volume: 0.25 },
  mine: { src: url("mina"), volume: 0.28 },
  falls: { src: url("cai"), volume: 0.17 },
  revive: { src: url("reanimar"), volume: 0.27 },
  whistle: { src: url("assobio"), volume: 0.7 },
  mission: { src: url("missao"), volume: 0.35 },
  /** Recorded very low: the hit comes 0.8 s into the file. */
  event: { src: url("evento"), volume: 3, offset: 0.1 },
  carAlarm: { src: url("alarme-carro"), volume: 1.9, offset: 0.12 },
  rain: { src: url("chuva"), volume: 0.75 },
  blackout: { src: url("apagao"), volume: 0.7, offset: 0.15 },
  radio: { src: url("radio"), volume: 1.1, offset: 0.2 },
  bus: { src: url("onibus"), volume: 0.5 },
} as const satisfies Record<string, SoundClip>;

/** The city, under everything else during the match. */
export const AMBIENCE: LoopClip = { src: url("ambiencia"), volume: 1.2, loopStart: 0, loopEnd: 20 };

export const SOUND_URLS: readonly string[] = [...Object.values(SOUNDS), AMBIENCE].map(
  (clip) => clip.src,
);

const WEAPON_SOUNDS: Readonly<Record<WeaponKind, SoundClip>> = {
  fist: SOUNDS.fist,
  pipe: SOUNDS.metal,
  crowbar: SOUNDS.metal,
  knife: SOUNDS.knife,
  bat: SOUNDS.bat,
  axe: SOUNDS.axe,
  chainsaw: SOUNDS.chainsaw,
  pistol: SOUNDS.pistol,
  shotgun: SOUNDS.shotgun,
  crossbow: SOUNDS.crossbow,
  rifle: SOUNDS.rifle,
};
/** Heard even when nobody is hit; the sound of the others is the one of the blow. */
const LOUD: ReadonlySet<ItemKind> = new Set<ItemKind>(["pistol", "shotgun", "rifle", "chainsaw"]);

const EVENT_SOUNDS: Partial<Record<EventId, SoundClip>> = {
  car_alarm: SOUNDS.carAlarm,
  rain: SOUNDS.rain,
  blackout: SOUNDS.blackout,
  cry: SOUNDS.scream,
};

/* Seconds. */
/** Between a blow and the zombie that falls with it. */
const KILL_AFTER = 0.35;
/** The chainsaw and the fire take longer. */
const SLOW_KILL_AFTER = 0.9;
/** The event is turned together with the siren of the round: it waits for the loudest part. */
const EVENT_AFTER = 1.5;
/** The card leaves the pile and turns before telling who is in it. */
const CARD_AFTER = 0.5;
/** The zombies walk before they reach a trap. */
const TRAP_AFTER = 0.6;
/** The result waits for who fell, or for the bus to leave. */
const RESULT_AFTER = 0.8;
const RESULT_AFTER_BUS = 2;

const at = (clip: SoundClip, delay: number): SoundClip => ({ ...clip, delay });

const withKills = (clip: SoundClip, kills: readonly unknown[], after = KILL_AFTER): SoundClip[] =>
  kills.length > 0 ? [clip, at(SOUNDS.zombieDies, (clip.delay ?? 0) + after)] : [clip];

function attackSounds(e: Extract<GameEvent, { type: "attacked" }>): SoundClip[] {
  if (hitCount(e) === 0 && !LOUD.has(e.weapon)) return [SOUNDS.miss];
  const clip = WEAPON_SOUNDS[e.weapon as WeaponKind] ?? SOUNDS.fist;
  return withKills(clip, e.kills, e.weapon === "chainsaw" ? SLOW_KILL_AFTER : KILL_AFTER);
}

function cardSound(e: Extract<GameEvent, { type: "zombie_card" }>): SoundClip {
  if (e.zombies.colossus) return SOUNDS.colossus;
  if (e.card === "cry") return SOUNDS.scream;
  return Object.values(e.zombies).some((count) => count > 0) ? SOUNDS.zombies : SOUNDS.nobody;
}

/** What an event sounds like; [] for silence. An attack: when the dice land (the throw sounds before). */
export function soundsFor(e: GameEvent): SoundClip[] {
  switch (e.type) {
    case "round":
      return [SOUNDS.round];
    case "turn":
      return [SOUNDS.turn];
    case "rolled":
      return [SOUNDS.dice];
    case "leveled":
    case "determination":
      return [SOUNDS.level];
    case "attacked":
      return attackSounds(e);
    case "molotov":
      return withKills(SOUNDS.molotov, e.kills, SLOW_KILL_AFTER);
    case "trapped":
      return withKills(at(e.trap === "mine" ? SOUNDS.mine : SOUNDS.trap, TRAP_AFTER), e.kills);
    case "door":
      return [e.what === "reinforced" ? SOUNDS.reinforce : SOUNDS.door];
    case "door_hit":
      return [e.destroyed ? SOUNDS.doorBreaks : SOUNDS.doorHit];
    case "searched":
      return [SOUNDS.search];
    case "event":
      return [at(EVENT_SOUNDS[e.event] ?? SOUNDS.event, EVENT_AFTER)];
    case "zombie_card":
      return [at(cardSound(e), CARD_AFTER)];
    case "picked":
    case "dropped":
    case "gave":
      return [SOUNDS.item];
    case "used":
      return [e.item === "ammo" || e.item === "fuel" ? SOUNDS.reload : SOUNDS.item];
    case "healed":
      return [SOUNDS.heal];
    case "alarm":
      return [SOUNDS.alarm];
    case "trap_set":
      return [SOUNDS.setTrap];
    case "revived":
      return [SOUNDS.revive];
    case "shouted":
    case "decoy":
    case "watched":
      return [SOUNDS.whistle];
    case "mission_item":
    case "sample":
    case "research":
    case "perk":
      return [SOUNDS.mission];
    case "broadcast":
      return [SOUNDS.radio];
    case "departed":
      return [SOUNDS.bus];
    case "screamed":
      return [SOUNDS.scream];
    case "bitten":
      return [SOUNDS.bite];
    case "zombies_moved":
      return [SOUNDS.steps];
    case "fell":
    case "died":
      return [SOUNDS.falls];
    case "over":
      return [e.result === "won" ? SOUNDS.win : SOUNDS.lose];
    case "moved":
    case "refused":
    case "peeked":
    case "takeover":
    case "left":
      return [];
  }
}

/** They sound when they show up on the screen, not when they arrive. */
const SHOWN_LATER: ReadonlySet<GameEvent["type"]> = new Set<GameEvent["type"]>([
  "attacked",
  "searched",
  "zombie_card",
  "event",
]);

/**
 * The sounds of what arrived together, in order: each one once, however many zombies bite or walk.
 * The siren of the round covers the call of the first turn, and the end of the match leaves room
 * only for what caused it.
 */
export function burstSounds(fresh: readonly GameEvent[]): SoundClip[][] {
  const over = fresh.find((e) => e.type === "over");
  const bus = fresh.some((e) => e.type === "departed");
  const round = fresh.some((e) => e.type === "round");
  const heard = new Set<string>();
  const plans = fresh.flatMap((e) => {
    if (SHOWN_LATER.has(e.type) || e === over || (round && e.type === "turn")) return [];
    if (over && e.type !== "departed" && e.type !== "fell" && e.type !== "died") return [];
    const clips = soundsFor(e).filter((clip) => !heard.has(clip.src));
    clips.forEach((clip) => heard.add(clip.src));
    return clips.length > 0 ? [clips] : [];
  });
  if (over)
    plans.push(soundsFor(over).map((clip) => at(clip, bus ? RESULT_AFTER_BUS : RESULT_AFTER)));
  return plans;
}
