/** Every number of Última Sirene that may need balancing. Texts shown to players are in pt-BR. */

export const MAX_HEALTH = 6;
export const ENERGY_PER_ROUND = 4;
export const INVENTORY_SLOTS = 5;
export const REVIVED_HEALTH = 2;
/** Falling this many times kills at once. */
export const DEADLY_FALL = 2;

export const ROUNDS = 12;
export const MAX_ZOMBIES = 40;
export const COLOSSUS_ROUND = 8;

export const CLOSED_DOOR_HP = 3;
export const REINFORCED_DOOR_HP = 6;

/** Cost, for zombies, of going through each kind of passage. */
export const ZOMBIE_PATH_COST = { free: 1, closed: 3, reinforced: 5 } as const;
/** Screamers shout when a standing survivor is this close (zombie path cost). */
export const SHOUT_RANGE = 2;
export const SHOUT_NOISE = 3;

export const SURVIVORS_MS = 120_000;
/** Everyone is warned when this much is left. */
export const LAST_CALL_MS = 30_000;
export const OFFER_MS = 15_000;
/** A disconnected player counts as ready after this. */
export const ABSENT_READY_MS = 15_000;
export const FINAL_MS = 15_000;
/** Length of each step of the horde on the TV; steps where nothing happens are skipped. 15 s at most in total. */
export const HORDE_STEP_MS = { shout: 2_500, attack: 4_000, move: 3_500, arrive: 3_000 } as const;
export const LOG_SIZE = 60;

/** Groups per round, by the number of players at the start. */
export const GROUPS_BY_PLAYERS: Readonly<Record<number, number>> = { 1: 2, 2: 2, 3: 3, 4: 3, 5: 4, 6: 4 };

export type ActionKind =
  "move" | "open" | "close" | "reinforce" | "search" | "attack" | "use" | "give" | "pickup" | "revive" | "shout" | "mission";

export const ACTION_COST: Readonly<Record<ActionKind, number>> = {
  move: 1, open: 1, close: 1, reinforce: 1, search: 1, attack: 1, use: 1, give: 1, pickup: 1, revive: 2, shout: 1, mission: 1,
};
/** Extra energy to leave a place with an active zombie. */
export const ESCAPE_COST = 1;
/** Noise of the actions whose noise doesn't come from an item. */
export const ACTION_NOISE = { open: 1, reinforce: 1, search: 1, shout: 3 } as const;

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
}

export const ZOMBIES: Readonly<Record<ZombieKind, ZombieSpec>> = {
  walker: { name: "Errante", plural: "Errantes", health: 1, moves: 1, damage: 1, doorDamage: 1, text: "Segue o alerta." },
  sniffer: { name: "Farejador", plural: "Farejadores", health: 1, moves: 2, damage: 1, doorDamage: 1, text: "Ignora o barulho e persegue o sobrevivente de pé com menos vida." },
  screamer: { name: "Gritador", plural: "Gritadores", health: 2, moves: 1, damage: 0, doorDamage: 1, text: "Perto de alguém, grita e atrai os outros." },
  armored: { name: "Blindado", plural: "Blindados", health: 3, moves: 1, damage: 2, doorDamage: 3, text: "Segue o alerta." },
  colossus: { name: "Colosso", plural: "Colossos", health: 10, moves: 1, damage: 3, doorDamage: 6, text: "Segue o alerta. Só aparece uma vez." },
};

export type Group = Partial<Record<ZombieKind, number>>;

/** `ARRIVALS[tier].groups[die - 1]`; a tier is valid from round `from` on. */
export const ARRIVALS: readonly { from: number; groups: readonly Group[] }[] = [
  { from: 1, groups: [{ walker: 1 }, { walker: 1 }, { walker: 1 }, { walker: 1 }, { walker: 2 }, { sniffer: 1 }] },
  { from: 4, groups: [{ walker: 2 }, { walker: 2 }, { walker: 3 }, { sniffer: 1 }, { screamer: 1 }, { armored: 1 }] },
  { from: 7, groups: [{ walker: 3 }, { sniffer: 2 }, { screamer: 1, walker: 1 }, { armored: 1 }, { armored: 1 }, { armored: 1, walker: 2 }] },
  { from: 10, groups: [{ walker: 4 }, { sniffer: 3 }, { screamer: 1, walker: 2 }, { armored: 1, sniffer: 1 }, { armored: 2 }, { armored: 2, walker: 2 }] },
];

export type WeaponKind =
  "pipe" | "knife" | "crowbar" | "bat" | "axe" | "chainsaw" | "pistol" | "shotgun" | "crossbow" | "rifle";
export type ItemKind =
  | WeaponKind
  | "bandage" | "medkit" | "energy" | "ammo" | "fuel" | "planks" | "molotov" | "alarm" | "vest" | "flashlight"
  /** Mission items. */
  | "antenna";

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

export const BANDAGE_HEAL = 2;
export const MEDKIT_HEAL = 4;
export const ENERGY_DRINK = 2;
export const MOLOTOV = { range: 1, damage: 3, noise: 3 } as const;
export const ALARM = { range: 1, noise: 4 } as const;
export const VEST_ABSORBS = 3;

export const ITEMS: Readonly<Record<ItemKind, { name: string; text: string }>> = {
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
  energy: { name: "Energético", text: "Dá +2 de energia nesta rodada, sem custo." },
  ammo: { name: "Munição", text: "Recarrega totalmente uma arma de disparo." },
  fuel: { name: "Combustível", text: "Recarrega totalmente a Motosserra." },
  planks: { name: "Tábuas", text: "Permite reforçar uma porta fechada." },
  molotov: { name: "Coquetel Molotov", text: "3 de dano a todos os zumbis e sobreviventes de pé em um local a até 1 de distância." },
  alarm: { name: "Despertador", text: "Faz 4 de barulho no próprio local ou em um a 1 de distância." },
  vest: { name: "Colete", text: "Absorve os primeiros 3 pontos de dano e é destruído." },
  flashlight: { name: "Lanterna", text: "Ao vasculhar, veja 2 itens e escolha 1." },
  antenna: { name: "Peça de Antena", text: "Item de missão. Instale no Estúdio da Rádio." },
};

export const isWeapon = (kind: ItemKind): kind is WeaponKind => kind in WEAPONS;
export const isMissionItem = (kind: ItemKind): boolean => kind === "antenna";

export type CharacterId = "iris" | "tonho" | "dara" | "ramiro" | "lucia" | "caique";

/** Everybody also starts with `STARTING_WEAPON`. Their abilities belong to step 5 of the document (not implemented yet). */
export const CHARACTERS: Readonly<Record<CharacterId, { name: string; job: string; item: ItemKind }>> = {
  iris: { name: "Íris", job: "Paramédica", item: "bandage" },
  tonho: { name: "Tonho", job: "Mecânico", item: "planks" },
  dara: { name: "Dara", job: "Entregadora", item: "energy" },
  ramiro: { name: "Ramiro", job: "Segurança", item: "bat" },
  lucia: { name: "Lúcia", job: "Bibliotecária", item: "flashlight" },
  caique: { name: "Caíque", job: "Radioamador", item: "alarm" },
};
export const CHARACTER_IDS = Object.keys(CHARACTERS) as CharacterId[];
export const STARTING_WEAPON: ItemKind = "pipe";

/** The transmission of mission "radio". */
export const BROADCAST = { rounds: 2, noise: 5 } as const;
