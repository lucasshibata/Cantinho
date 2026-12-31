/** Every number of Última Sirene that may need balancing. Texts shown to players are in pt-BR. */

export const MAX_HEALTH = 6;
/** Actions of a turn, before the bonus of the danger (`DANGERS`). */
export const ENERGY_PER_TURN = 3;
export const INVENTORY_SLOTS = 5;
export const REVIVED_HEALTH = 2;
/** Falling this many times kills at once. */
export const DEADLY_FALL = 2;

export const MAX_ZOMBIES = 40;
export const COLOSSUS_ROUND = 8;

export const CLOSED_DOOR_HP = 3;
export const REINFORCED_DOOR_HP = 6;

/** Cost, for zombies, of going through each kind of passage. */
export const ZOMBIE_PATH_COST = { free: 1, closed: 3, reinforced: 5 } as const;
/** Screamers shout when a standing survivor is this close (zombie path cost). */
export const SHOUT_RANGE = 2;
export const SHOUT_NOISE = 3;

/** The roll for the order: who takes longer than this has the die rolled for them. */
export const ORDER_ROLL_MS = 12_000;
/** How long the final order stays on the screen. */
export const ORDER_SHOW_MS = 5_000;
/** The turn of a disconnected player ends after this. */
export const ABSENT_SKIP_MS = 15_000;
export const FINAL_MS = 15_000;
/** How long a drawn card stays on the TV: it leaves the pile, turns and is read. */
export const CARD_SHOW_MS = 3_000;
/** The 3D dice of an attack (`DICE_THROW_MS`, 1.4 s) and a moment to read them: the horde and the bots wait for it. */
export const DICE_SHOW_MS = 2_600;
/** Length of each step of the horde on the TV; steps where nothing happens are skipped. `arrive` takes `CARD_SHOW_MS` per card. */
export const HORDE_STEP_MS = { shout: 2_500, attack: 4_000, move: 2_000 } as const;
/** How long the pieces walk on the map of the TV. The one of the zombies fits in `HORDE_STEP_MS.move`. */
export const WALK_MS = { zombies: 1_100, player: 600 } as const;
export const LOG_SIZE = 60;

export type Difficulty = "easy" | "normal" | "hard";
/** `groups`: added to the ones of the size of the table (never below 1). */
export const DIFFICULTIES: Readonly<Record<Difficulty, { name: string; text: string; groups: number; colossusRound: number }>> = {
  easy: { name: "Fácil", text: "Chega 1 grupo a menos por rodada, e o Colosso só vem na rodada 10.", groups: -1, colossusRound: 10 },
  normal: { name: "Normal", text: "O Colosso vem na rodada 8.", groups: 0, colossusRound: COLOSSUS_ROUND },
  hard: { name: "Difícil", text: "Chega 1 grupo a mais por rodada, e o Colosso já vem na rodada 7.", groups: 1, colossusRound: 7 },
};
export const DIFFICULTY_IDS = Object.keys(DIFFICULTIES) as Difficulty[];

/** Groups per round, by the number of players at the start. */
export const GROUPS_BY_PLAYERS: Readonly<Record<number, number>> = { 1: 1, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5 };

export type ActionKind =
  "move" | "open" | "close" | "reinforce" | "search" | "attack" | "use" | "give" | "pickup" | "revive" | "shout" | "mission" | "research" | "decoy";

export const ACTION_COST: Readonly<Record<ActionKind, number>> = {
  move: 1, open: 1, close: 1, reinforce: 1, search: 1, attack: 1, use: 1, give: 1, pickup: 1, revive: 2, shout: 1, mission: 1, research: 2, decoy: 0,
};
/** Extra energy to leave a place with an active zombie. */
export const ESCAPE_COST = 1;
/** Noise of the actions whose noise doesn't come from an item. */
export const ACTION_NOISE = { open: 1, reinforce: 1, search: 1, shout: 3, research: 2 } as const;

export type ZombieKind = "walker" | "sniffer" | "screamer" | "armored" | "colossus";

export interface ZombieSpec {
  name: string;
  plural: string;
  health: number;
  moves: number;
  damage: number;
  doorDamage: number;
  /** One line for the rules on the phone. */
  text: string;
  /** Levels for who eliminates it. */
  levels: number;
}

export const ZOMBIES: Readonly<Record<ZombieKind, ZombieSpec>> = {
  walker: { name: "Errante", plural: "Errantes", health: 1, moves: 1, damage: 1, doorDamage: 1, text: "Segue o alerta.", levels: 1 },
  sniffer: { name: "Farejador", plural: "Farejadores", health: 1, moves: 2, damage: 1, doorDamage: 1, text: "Ignora o barulho e persegue o sobrevivente de pé com menos vida.", levels: 1 },
  screamer: { name: "Gritador", plural: "Gritadores", health: 2, moves: 1, damage: 0, doorDamage: 1, text: "Perto de alguém, grita e atrai os outros.", levels: 1 },
  armored: { name: "Blindado", plural: "Blindados", health: 3, moves: 1, damage: 2, doorDamage: 3, text: "Segue o alerta.", levels: 1 },
  colossus: { name: "Colosso", plural: "Colossos", health: 10, moves: 1, damage: 3, doorDamage: 6, text: "Segue o alerta. Só aparece uma vez.", levels: 5 },
};

export type Group = Partial<Record<ZombieKind, number>>;

/**
 * One level per zombie eliminated, without a limit. The levels cross four dangers, told by their colors:
 * the one of the survivor gives actions, and the highest one of the group says what the horde brings.
 * `from`: the first level of it. `energy`: extra actions per turn.
 */
export const DANGERS: readonly { name: string; from: number; energy: number }[] = [
  { name: "Azul", from: 0, energy: 0 },
  { name: "Amarelo", from: 6, energy: 1 },
  { name: "Laranja", from: 15, energy: 1 },
  { name: "Vermelho", from: 28, energy: 1 },
];

/** From 1 (blue) to 4 (red). */
export const dangerOf = (level: number): number => DANGERS.filter((d) => d.from <= level).length;
export const energyAt = (danger: number): number => ENERGY_PER_TURN + (DANGERS[danger - 1]?.energy ?? 0);

export type ZombieCardId = "silence" | "stray" | "pair" | "pack" | "scouts" | "scream" | "heavy" | "colossus" | "cry" | "target_sniffer" | "target_screamer" | "target_armored";

/**
 * The pile of zombie cards: drawn by each group that arrives and by who opens a house for the first
 * time. `groups[danger - 1]`: what comes, by the highest danger in the group. `copies`: how many in the pile.
 */
export const ZOMBIE_CARDS: Readonly<Record<ZombieCardId, { name: string; copies: number; groups: readonly [Group, Group, Group, Group] }>> = {
  silence: { name: "Silêncio", copies: 5, groups: [{}, {}, { walker: 1 }, { walker: 2 }] },
  stray: { name: "Perdido", copies: 4, groups: [{}, { walker: 1 }, { walker: 2 }, { walker: 3 }] },
  pair: { name: "Dupla", copies: 4, groups: [{ walker: 1 }, { walker: 2 }, { walker: 3 }, { walker: 4 }] },
  pack: { name: "Bando", copies: 4, groups: [{ walker: 2 }, { walker: 2 }, { walker: 3 }, { sniffer: 2, walker: 2 }] },
  scouts: { name: "Batedores", copies: 3, groups: [{ sniffer: 1 }, { sniffer: 1 }, { sniffer: 1, walker: 2 }, { sniffer: 2, walker: 2 }] },
  scream: { name: "Grito na Noite", copies: 3, groups: [{ walker: 1 }, { screamer: 1 }, { screamer: 1, walker: 2 }, { screamer: 1, walker: 3 }] },
  heavy: { name: "Tropa de Choque", copies: 3, groups: [{ walker: 1 }, { armored: 1 }, { armored: 1, walker: 2 }, { armored: 2, walker: 2 }] },
  /** Never shuffled in: it is put on the top of the pile for the arrival of round `COLOSSUS_ROUND`. */
  colossus: { name: "Colosso", copies: 0, groups: [{ colossus: 1 }, { colossus: 1 }, { colossus: 1 }, { colossus: 1 }] },
  /** Event "cry": it comes besides the groups. */
  cry: { name: "Grito Distante", copies: 0, groups: [{ screamer: 1 }, { screamer: 1 }, { screamer: 1 }, { screamer: 1 }] },
  /** Mission "sample": the kinds nobody has seen yet come by themselves (`TARGET_ROUNDS`). */
  target_sniffer: { name: "Cobaia", copies: 0, groups: [{ sniffer: 1 }, { sniffer: 1 }, { sniffer: 1 }, { sniffer: 1 }] },
  target_screamer: { name: "Cobaia", copies: 0, groups: [{ screamer: 1 }, { screamer: 1 }, { screamer: 1 }, { screamer: 1 }] },
  target_armored: { name: "Cobaia", copies: 0, groups: [{ armored: 1 }, { armored: 1 }, { armored: 1 }, { armored: 1 }] },
};

export type WeaponKind =
  "fist" | "pipe" | "knife" | "crowbar" | "bat" | "axe" | "chainsaw" | "pistol" | "shotgun" | "crossbow" | "rifle";
export type TrapKind = "bear_trap" | "wire" | "mine";
export type ItemKind =
  | WeaponKind
  | TrapKind
  | "bandage" | "medkit" | "energy" | "ammo" | "fuel" | "planks" | "molotov" | "alarm" | "vest" | "flashlight"
  /** Mission items. */
  | "antenna" | "key" | "canister" | "sample";

export interface WeaponSpec {
  minRange: number;
  /** 0 = melee; more = shooting. */
  range: number;
  dice: number;
  /** A die equal or above it hits. */
  hits: number;
  damage: number;
  noise: number;
  /** Null = no limit. */
  charges: number | null;
}

export const WEAPONS: Readonly<Record<WeaponKind, WeaponSpec>> = {
  fist: { minRange: 0, range: 0, dice: 1, hits: 5, damage: 1, noise: 0, charges: null },
  pipe: { minRange: 0, range: 0, dice: 2, hits: 4, damage: 1, noise: 1, charges: null },
  knife: { minRange: 0, range: 0, dice: 2, hits: 4, damage: 1, noise: 0, charges: null },
  crowbar: { minRange: 0, range: 0, dice: 2, hits: 4, damage: 1, noise: 1, charges: null },
  bat: { minRange: 0, range: 0, dice: 3, hits: 4, damage: 1, noise: 1, charges: null },
  axe: { minRange: 0, range: 0, dice: 2, hits: 4, damage: 2, noise: 1, charges: null },
  chainsaw: { minRange: 0, range: 0, dice: 5, hits: 4, damage: 2, noise: 4, charges: 4 },
  pistol: { minRange: 0, range: 1, dice: 2, hits: 4, damage: 1, noise: 2, charges: 6 },
  shotgun: { minRange: 0, range: 1, dice: 4, hits: 4, damage: 1, noise: 3, charges: 4 },
  crossbow: { minRange: 0, range: 2, dice: 1, hits: 3, damage: 2, noise: 0, charges: 5 },
  rifle: { minRange: 1, range: 2, dice: 2, hits: 3, damage: 2, noise: 3, charges: 5 },
};

/** `item` of an attack with bare hands (the ids of real items start at 1). */
export const FIST_ID = 0;

export const BANDAGE_HEAL = 2;
export const MEDKIT_HEAL = 4;
export const ENERGY_DRINK = 2;
export const MOLOTOV = { range: 1, damage: 3, noise: 3 } as const;
export const ALARM = { range: 1, noise: 4 } as const;
export const VEST_ABSORBS = 3;

/**
 * Set where the survivor is, one per place. Only zombies that walk into the place set it off: not the ones
 * already there, nor the ones that a card puts there. `zombies`: how many it catches; null = all that come
 * in the same turn of the horde.
 */
export const TRAPS: Readonly<Record<TrapKind, { damage: number; zombies: number | null }>> = {
  bear_trap: { damage: 3, zombies: 1 },
  wire: { damage: 1, zombies: 4 },
  mine: { damage: 2, zombies: null },
};
export const TRAP_KINDS = Object.keys(TRAPS) as TrapKind[];
export const isTrap = (kind: ItemKind): kind is TrapKind => kind in TRAPS;

export const ITEMS: Readonly<Record<ItemKind, { name: string; text: string }>> = {
  fist: { name: "Soco", text: "Para quem está sem arma. Fraco, mas sempre à mão." },
  pipe: { name: "Cano de Ferro", text: "Corpo a corpo." },
  knife: { name: "Faca", text: "Corpo a corpo, sem barulho." },
  crowbar: { name: "Pé de Cabra", text: "Corpo a corpo. Com ele, abrir portas não faz barulho." },
  bat: { name: "Taco", text: "Corpo a corpo." },
  axe: { name: "Machado", text: "Corpo a corpo, 2 de dano por acerto." },
  chainsaw: { name: "Motosserra", text: "Corpo a corpo, forte e barulhenta. Recarrega com Combustível." },
  pistol: { name: "Pistola", text: "Disparo. Recarrega com Munição." },
  shotgun: { name: "Espingarda", text: "Disparo. Recarrega com Munição." },
  crossbow: { name: "Besta", text: "Disparo sem barulho. Recarrega com Munição." },
  rifle: { name: "Rifle", text: "Disparo a distância; não atira no próprio local. Recarrega com Munição." },
  bandage: { name: "Bandagem", text: "Recupera 2 de vida, sua ou de alguém de pé no mesmo local." },
  medkit: { name: "Kit Médico", text: "Recupera 4 de vida, sua ou de alguém de pé no mesmo local." },
  energy: { name: "Energético", text: "Dá +2 de energia neste turno, sem custo." },
  ammo: { name: "Munição", text: "Recarrega totalmente uma arma de disparo." },
  fuel: { name: "Combustível", text: "Recarrega totalmente a Motosserra." },
  planks: { name: "Tábuas", text: "Permite reforçar uma porta fechada." },
  molotov: { name: "Coquetel Molotov", text: "3 de dano a todos os zumbis e sobreviventes de pé em um local a até 1 de distância." },
  alarm: { name: "Despertador", text: "Faz 4 de barulho no próprio local ou em um a 1 de distância." },
  vest: { name: "Colete", text: "Absorve os primeiros 3 pontos de dano e é destruído." },
  flashlight: { name: "Lanterna", text: "Ao vasculhar, veja 2 itens e escolha 1." },
  bear_trap: { name: "Armadilha de Urso", text: "Arme onde você está. Fere só o primeiro zumbi que entrar ali." },
  wire: { name: "Arame Farpado", text: "Arme onde você está. Fere os próximos 4 zumbis que entrarem ali." },
  mine: { name: "Mina Caseira", text: "Arme onde você está. Fere todos os zumbis que entrarem ali na mesma rodada." },
  antenna: { name: "Peça de Antena", text: "Item de missão. Instale no Estúdio da Rádio." },
  key: { name: "Chave", text: "Item de missão. Leve ao ônibus, na Praça Central." },
  canister: { name: "Galão", text: "Item de missão. Leve ao ônibus, na Praça Central." },
  sample: { name: "Amostra", text: "Item de missão. Leve à Recepção do Hospital." },
};

/** The pile of item cards: every search draws one. What is used up goes to the discard, which becomes the pile again. */
export const ITEM_DECK: Readonly<Partial<Record<ItemKind, number>>> = {
  pipe: 2, knife: 2, crowbar: 1, bat: 2, axe: 1, chainsaw: 1, pistol: 2, shotgun: 1, crossbow: 1, rifle: 1,
  bandage: 6, medkit: 2, energy: 3, ammo: 4, fuel: 2, planks: 3, molotov: 3, alarm: 3, vest: 2, flashlight: 2,
  bear_trap: 2, wire: 2, mine: 2,
};

export const isWeapon = (kind: ItemKind): kind is WeaponKind => kind in WEAPONS;
export const isMissionItem = (kind: ItemKind): boolean =>
  kind === "antenna" || kind === "key" || kind === "canister" || kind === "sample";

export type CharacterId = "iris" | "tonho" | "dara" | "ramiro" | "lucia" | "caique";

/** Nobody starts with items: what tells them apart is the ability. */
export const CHARACTERS: Readonly<Record<CharacterId, { name: string; job: string; ability: string }>> = {
  iris: { name: "Íris", job: "Paramédica", ability: "Seus itens de cura recuperam +1, e reanimar custa 1 de energia a menos." },
  tonho: { name: "Tonho", job: "Mecânico", ability: "Cada carta de Tábuas dele reforça 2 portas." },
  dara: { name: "Dara", job: "Entregadora", ability: "O primeiro movimento de cada rodada é de graça (fugir de zumbis ainda custa 1)." },
  ramiro: { name: "Ramiro", job: "Segurança", ability: "Joga 1 dado a mais nos ataques corpo a corpo." },
  lucia: { name: "Lúcia", job: "Bibliotecária", ability: "Vasculhar não faz barulho." },
  caique: { name: "Caíque", job: "Radioamador", ability: "Uma vez por rodada, de graça, faz 3 de barulho em um local a até 3 passos." },
};
export const ABILITY = {
  extraHeal: 1,
  reviveDiscount: 1,
  planksUses: 2,
  extraMeleeDice: 1,
  decoy: { range: 3, noise: 3 },
} as const;
export const CHARACTER_IDS = Object.keys(CHARACTERS) as CharacterId[];

/** The transmission of mission "radio". */
export const BROADCAST = { rounds: 2, noise: 5 } as const;

/** Mission "sample": the first one eliminated of each kind leaves a sample. */
export type SampleKind = "sniffer" | "screamer" | "armored";
/** From this round on, a kind that gave no sample and is not on the map comes with the first group. */
export const TARGET_ROUNDS: Readonly<Record<SampleKind, number>> = { sniffer: 3, screamer: 4, armored: 5 };
export const SAMPLE_KINDS = Object.keys(TARGET_ROUNDS) as SampleKind[];
/** Researches to be done at the hospital, one per survivor in each round. */
export const RESEARCHES = 3;

/** Events: one card per round, from this one on. Each lasts only its round. */
export const FIRST_EVENT_ROUND = 2;
export type EventId =
  | "silence" | "car_alarm" | "fog" | "blackout" | "rain" | "box"
  | "adrenaline" | "hinges" | "restless" | "roadblock" | "cry" | "breath";
export const EVENTS: Readonly<Record<EventId, { name: string; text: string }>> = {
  silence: { name: "Silêncio Estranho", text: "Nesta rodada chega 1 grupo a menos." },
  car_alarm: { name: "Alarme de Carro", text: "Um carro dispara: 4 de barulho naquela rua." },
  fog: { name: "Neblina", text: "Nenhuma arma alcança mais de 1 passo." },
  blackout: { name: "Queda de Energia", text: "Vasculhar custa 2 de energia." },
  rain: { name: "Chuva Forte", text: "Cada ação faz 1 de barulho a menos." },
  box: { name: "Caixa Perdida", text: "Uma Bandagem e uma Munição aparecem no chão de um prédio." },
  adrenaline: { name: "Adrenalina", text: "Quem está de pé ganha 1 de energia." },
  hinges: { name: "Dobradiças Velhas", text: "Cada porta fechada perde 1 de resistência. As reforçadas, não." },
  restless: { name: "Horda Inquieta", text: "Os Errantes andam 2 passos." },
  roadblock: { name: "Rua Bloqueada", text: "Uma entrada da horda está fechada: os grupos vêm pelas outras." },
  cry: { name: "Grito Distante", text: "Um Gritador chega além dos grupos." },
  breath: { name: "Fôlego", text: "Quem está de pé recupera 1 de vida." },
};
export const EVENT_IDS = Object.keys(EVENTS) as EventId[];
export const CAR_ALARM_NOISE = 4;
export const FOG_RANGE = 1;
export const BLACKOUT_SEARCH_COST = 2;
export const RESTLESS_MOVES = 2;

/** Determination: at the first delivery of the mission, everybody alive picks a bonus until the end. */
export type PerkId = "energy" | "health" | "dice";
export const PERKS: Readonly<Record<PerkId, { name: string; text: string }>> = {
  energy: { name: "Pressa", text: "+1 de energia por rodada, a partir da próxima." },
  health: { name: "Resistência", text: "+2 de vida máxima, e recupera 2 agora." },
  dice: { name: "Mira", text: "+1 dado em todos os ataques." },
};
export const PERK_IDS = Object.keys(PERKS) as PerkId[];
export const PERK_HEALTH = 2;
/** Who doesn't choose in this time gets `DEFAULT_PERK`. */
export const PERK_MS = 45_000;
export const DEFAULT_PERK: PerkId = "energy";

/** Who died keeps watching over the others: noise anywhere or a look at the next event, once per round. */
export const WATCH_NOISE = 2;

/** After this many whole rounds away, somebody else may play for who is disconnected. */
export const TAKEOVER_ROUNDS = 2;
