/**
 * Every adjustable number (and the content) of Andarilhos. Balance the game here: the rules, the
 * screens and the tutorial read everything from this file.
 */

/* ---------- Path ---------- */

export const VIEWS = ["bamboo", "mountain", "sea"] as const;
export type ViewKind = (typeof VIEWS)[number];

/** A stop on the road. `inn` also stands for the destination (the last position). */
export type StopKind = "market" | "rice" | "temple" | "spring" | "encounter" | ViewKind;
export type SpaceKind = "village" | "inn" | StopKind;

/** A stop with a second place, used only with `DOUBLE_MIN_PLAYERS` or more. */
interface Stop {
  kind: StopKind;
  double?: true;
}
const s = (kind: StopKind): Stop => ({ kind });
const d = (kind: StopKind): Stop => ({ kind, double: true });

/** The 4 stretches. An inn is added after each one; the last inn is the destination. */
export const STRETCHES: readonly (readonly Stop[])[] = [
  [s("market"), d("rice"), s("bamboo"), d("temple"), s("sea"), d("encounter"), s("spring"), s("mountain"), d("market"), s("rice"), s("sea"), d("bamboo")],
  [s("encounter"), d("mountain"), s("spring"), s("rice"), d("sea"), s("temple"), d("bamboo"), s("market"), s("mountain"), d("spring"), s("encounter"), d("rice")],
  [s("temple"), d("sea"), s("market"), s("mountain"), d("spring"), s("bamboo"), d("rice"), s("encounter"), d("mountain"), s("temple"), s("sea"), d("market")],
  [s("rice"), d("encounter"), s("sea"), s("spring"), d("market"), s("mountain"), d("temple"), s("bamboo"), d("rice"), s("sea"), s("encounter"), d("mountain")],
];

export interface Space {
  kind: SpaceKind;
  /** 0 to 3 (the village belongs to the first stretch, each inn to the stretch it closes). */
  stretch: number;
  double: boolean;
}

/** Position 0 is the village, then the stops; the inns let everybody in. */
export const PATH: readonly Space[] = [
  { kind: "village", stretch: 0, double: false },
  ...STRETCHES.flatMap((stops, stretch): Space[] => [
    ...stops.map((stop) => ({ kind: stop.kind, stretch, double: stop.double ?? false })),
    { kind: "inn", stretch, double: false },
  ]),
];
export const DESTINATION = PATH.length - 1;
/** Positions of the inns, the destination included. */
export const INNS: readonly number[] = PATH.flatMap((space, i) => (space.kind === "inn" ? [i] : []));
/** Name of each place where everybody stops; the last one is the destination. */
export const VILLAGE_NAME = "Asagiri";
export const INN_NAMES = ["Hospedaria do Pinheiro", "Hospedaria da Garça", "Hospedaria da Lanterna", "Santuário de Hoshimine"] as const;

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 5;
/** One person alone plays at a table of this size (with bots). */
export const SOLO_PLAYERS = 4;
export const DOUBLE_MIN_PLAYERS = 4;

/* ---------- Stops ---------- */

export const RICE_COINS = 3;
/** Each outcome is equally likely. */
export const SPRING_POINTS = [2, 3] as const;
export const TEMPLE_MIN = 1;
export const TEMPLE_MAX = 3;
export const TEMPLE_POINTS_PER_COIN = 1;
/** Parts of each painting; part N is worth N points. */
export const VIEW_PARTS: Readonly<Record<ViewKind, number>> = { bamboo: 3, mountain: 4, sea: 5 };
/** An encounter that would reveal a part of a finished painting gives points instead. */
export const ENCOUNTER_FALLBACK_POINTS = 3;

/* ---------- Souvenirs ---------- */

export const CATEGORIES = ["ceramics", "sweets", "fabrics", "amulets"] as const;
export type Category = (typeof CATEGORIES)[number];
export const MARKET_SIZE = 3;
/** Value of the 1st, 2nd, 3rd and 4th souvenir of a set of different categories. */
export const SET_POINTS = [1, 3, 5, 7] as const;

export interface SouvenirInfo {
  id: string;
  name: string;
  category: Category;
  cost: 1 | 2 | 3;
}
const souvenir = (id: string, name: string, category: Category, cost: 1 | 2 | 3): SouvenirInfo => ({ id, name, category, cost });
/** One card of each. */
export const SOUVENIRS: readonly SouvenirInfo[] = [
  souvenir("tea-bowl", "Tigela de chá", "ceramics", 2),
  souvenir("sake-flask", "Garrafinha de saquê", "ceramics", 2),
  souvenir("wind-bell", "Sino de vento", "ceramics", 1),
  souvenir("blue-plate", "Prato azul", "ceramics", 3),
  souvenir("small-vase", "Vaso de uma flor", "ceramics", 1),
  souvenir("incense-holder", "Incensário", "ceramics", 3),
  souvenir("dango", "Dango", "sweets", 1),
  souvenir("mochi", "Mochi", "sweets", 1),
  souvenir("sugar-stars", "Estrelinhas de açúcar", "sweets", 1),
  souvenir("bean-cake", "Bolinho de feijão", "sweets", 2),
  souvenir("rice-cracker", "Biscoito de arroz", "sweets", 1),
  souvenir("yokan", "Yokan", "sweets", 2),
  souvenir("indigo-scarf", "Lenço índigo", "fabrics", 2),
  souvenir("wrapping-cloth", "Furoshiki", "fabrics", 1),
  souvenir("silk-sash", "Faixa de seda", "fabrics", 3),
  souvenir("summer-robe", "Yukata de verão", "fabrics", 3),
  souvenir("woven-pouch", "Bolsinha trançada", "fabrics", 2),
  souvenir("noren", "Cortina de porta", "fabrics", 2),
  souvenir("fox-charm", "Amuleto da raposa", "amulets", 2),
  souvenir("paper-crane", "Tsuru de papel", "amulets", 1),
  souvenir("wooden-plaque", "Plaquinha de desejos", "amulets", 1),
  souvenir("travel-charm", "Amuleto de viagem", "amulets", 2),
  souvenir("stone-frog", "Sapinho de pedra", "amulets", 3),
  souvenir("red-daruma", "Daruma vermelho", "amulets", 3),
];

/* ---------- Meals ---------- */

/** Dishes on the menu beyond the number of players. */
export const EXTRA_DISHES = 1;
export const MEAL_POINTS = 6;

export interface DishInfo {
  id: string;
  name: string;
  cost: 1 | 2 | 3;
}
const dish = (id: string, name: string, cost: 1 | 2 | 3): DishInfo => ({ id, name, cost });
export const DISHES: readonly DishInfo[] = [
  dish("onigiri", "Onigiri", 1),
  dish("miso-soup", "Sopa de missô", 1),
  dish("dango-soup", "Caldo de dango", 1),
  dish("tofu", "Tofu grelhado", 1),
  dish("soba", "Soba", 2),
  dish("udon", "Udon", 2),
  dish("tempura", "Tempurá", 2),
  dish("yakitori", "Yakitori", 2),
  dish("donburi", "Donburi", 2),
  dish("sushi", "Sushi", 3),
  dish("unagi", "Enguia na brasa", 3),
  dish("sashimi", "Sashimi", 3),
  dish("nabe", "Cozido nabe", 3),
];

/* ---------- Encounters ---------- */

export type EncounterEffect =
  | { kind: "coins"; amount: number }
  | { kind: "points"; amount: number }
  | { kind: "souvenir" }
  | { kind: "view"; view: ViewKind };
export interface EncounterInfo {
  id: string;
  name: string;
  /** One sentence, in the traveler's voice or about them. */
  line: string;
  /** Cards in the deck. */
  copies: number;
  effect: EncounterEffect;
}
export const ENCOUNTERS: readonly EncounterInfo[] = [
  { id: "ferryman", name: "Barqueiro aposentado", line: "Ele divide com você a última gorjeta.", copies: 2, effect: { kind: "coins", amount: 3 } },
  { id: "silk-trader", name: "Vendedor de seda", line: "Você ajuda a carregar os rolos e ele agradece.", copies: 1, effect: { kind: "coins", amount: 2 } },
  { id: "old-swordsman", name: "Espadachim grisalho", line: "Ele conta uma história que vale a viagem.", copies: 2, effect: { kind: "points", amount: 3 } },
  { id: "flute-player", name: "Tocadora de flauta", line: "A música acompanha você pelo caminho.", copies: 1, effect: { kind: "points", amount: 2 } },
  { id: "toy-maker", name: "Artesão de brinquedos", line: "Ele insiste em dar uma lembrança.", copies: 3, effect: { kind: "souvenir" } },
  { id: "bamboo-cutter", name: "Cortadora de bambu", line: "Ela mostra uma trilha escondida no bambuzal.", copies: 1, effect: { kind: "view", view: "bamboo" } },
  { id: "mountain-guide", name: "Guia da montanha", line: "Ele espera a neblina abrir com você.", copies: 1, effect: { kind: "view", view: "mountain" } },
  { id: "pearl-diver", name: "Mergulhadora de pérolas", line: "Ela aponta o melhor lugar para ver o mar.", copies: 2, effect: { kind: "view", view: "sea" } },
];

/* ---------- Travelers ---------- */

/** What triggers an ability. `amount` is its size. */
export type Ability =
  /** Coins when stopping at a market, before buying. */
  | { kind: "market_coins"; amount: number }
  /** Points per part of a painting (also the ones from encounters). */
  | { kind: "view_points"; amount: number }
  /** Points per meal eaten. */
  | { kind: "meal_points"; amount: number }
  /** Extra coins offered from the bank in each temple visit (they count and score). */
  | { kind: "temple_gift"; amount: number }
  /** Extra coins at the rice field. */
  | { kind: "rice_coins"; amount: number }
  /** Extra points at a hot spring. */
  | { kind: "spring_points"; amount: number }
  /** Coins per encounter, besides its effect. */
  | { kind: "encounter_coins"; amount: number }
  /** Coins when being the first to arrive at an inn (the destination included). */
  | { kind: "first_inn_coins"; amount: number }
  /** Each meal costs less (never under 0). */
  | { kind: "meal_discount"; amount: number }
  /** Points per souvenir bought at a market. */
  | { kind: "souvenir_points"; amount: number };

export interface TravelerInfo {
  id: string;
  /** Proper name and role: "Sumire", "Mercadora". */
  name: string;
  role: string;
  coins: number;
  ability: Ability;
  /** The ability, in one short sentence. */
  text: string;
}
export const TRAVELERS_OFFERED = 2;
const traveler = (id: string, name: string, role: string, coins: number, ability: Ability, text: string): TravelerInfo => ({ id, name, role, coins, ability, text });
/** At least `MAX_PLAYERS * TRAVELERS_OFFERED`. Starting coins are what balances each ability. */
export const TRAVELERS: readonly TravelerInfo[] = [
  traveler("merchant", "Sumire", "Mercadora", 4, { kind: "market_coins", amount: 1 }, "Ganha 1 moeda em cada mercado."),
  traveler("painter", "Tomo", "Pintor", 4, { kind: "view_points", amount: 1 }, "Ganha 1 ponto extra por parte de paisagem."),
  traveler("cook", "Kiku", "Cozinheira", 6, { kind: "meal_points", amount: 1 }, "Ganha 1 ponto extra por refeição."),
  traveler("monk", "Ennin", "Monge", 9, { kind: "temple_gift", amount: 1 }, "Cada oferenda conta 1 moeda a mais, de graça."),
  traveler("farmer", "Goro", "Lavrador", 5, { kind: "rice_coins", amount: 1 }, "Ganha 1 moeda extra em cada arrozal."),
  traveler("bather", "Yuna", "Curandeira", 8, { kind: "spring_points", amount: 1 }, "Ganha 1 ponto extra em cada fonte termal."),
  traveler("storyteller", "Nao", "Contador de histórias", 5, { kind: "encounter_coins", amount: 1 }, "Ganha 1 moeda extra em cada encontro."),
  traveler("messenger", "Hayate", "Mensageiro", 7, { kind: "first_inn_coins", amount: 2 }, "Ganha 2 moedas ao chegar primeiro a uma hospedaria."),
  traveler("gourmet", "Mei", "Provadora", 5, { kind: "meal_discount", amount: 1 }, "Paga 1 moeda a menos em cada refeição."),
  traveler("collector", "Aki", "Colecionador", 6, { kind: "souvenir_points", amount: 1 }, "Ganha 1 ponto extra por lembrança comprada."),
];

/* ---------- Final awards ---------- */

/** In the order they are revealed. */
export const AWARDS = ["meals", "springs", "encounters", "souvenirs", "bamboo", "mountain", "sea", "temple"] as const;
export type AwardId = (typeof AWARDS)[number];
/** Most spent on meals, most springs, encounters and souvenirs: everybody tied gets it. */
export const ACHIEVEMENT_POINTS = 3;
/** First to finish each painting. */
export const FIRST_VIEW_POINTS = 3;
/** By place in offerings (ties: same place, the next place is skipped); past the last, the last value. */
export const TEMPLE_RANK_POINTS = [10, 7, 4, 2] as const;

/* ---------- Times (ms) ---------- */

/** One space of the walk, on every screen. A walk never takes longer than `WALK_MAX_MS`. */
export const WALK_STEP_MS = 260;
export const WALK_MAX_MS = 1_800;
/** Reading what happened at a stop. */
export const SHOW_MS = 3_000;
export const SHOW_ENCOUNTER_MS = 4_500;
/** The leader may play for somebody connected who takes longer than this (at once if disconnected). */
export const AUTO_PLAY_AFTER_MS = 30_000;
/** Each award: the name alone (suspense), then who got it. */
export const AWARD_SUSPENSE_MS = 2_500;
export const AWARD_REVEAL_MS = 3_500;
/** Final ranking before the room scoreboard. */
export const FINAL_MS = 15_000;

/* ---------- Bots ---------- */

export const BOT_MIN_MS = 1_200;
export const BOT_MAX_MS = 2_600;
/** How much a bot's opinion of each choice wobbles, in points. */
export const BOT_NOISE = 1;

export function travelerInfo(id: string): TravelerInfo | undefined {
  return TRAVELERS.find((t) => t.id === id);
}
export function souvenirInfo(id: string): SouvenirInfo | undefined {
  return SOUVENIRS.find((t) => t.id === id);
}
export function dishInfo(id: string): DishInfo | undefined {
  return DISHES.find((t) => t.id === id);
}
export function encounterInfo(id: string): EncounterInfo | undefined {
  return ENCOUNTERS.find((t) => t.id === id);
}
