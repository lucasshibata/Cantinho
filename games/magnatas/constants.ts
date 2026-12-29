/** Every adjustable number of Magnatas (board in `board.ts`, cards in `cards.ts`). */
export const SALARY = 200;
export const JAIL_FEE = 50;
export const JAIL_ATTEMPTS = 3;
/** The last double of a turn: it moves the pawn as usual, but gives no other roll. */
export const MAX_DOUBLES = 3;
export const HOTEL = 5;

/** `null` = "Clássico". The first of each list is the default. */
export const MINUTES_CHOICES = [60, 30, 90, null] as const;
export const CASH_CHOICES = [1_500, 1_000, 2_000] as const;

/* Rents */
/** Percent of the price: empty lot, 1 to 4 houses and hotel. */
export const LOT_RENT_PERCENT = [10, 50, 150, 300, 400, 500] as const;
/** Empty lot of a complete group. */
export const GROUP_RENT_PERCENT = 20;
/** By how many terminals the owner has. */
export const TERMINAL_RENT = [25, 50, 100, 200] as const;
/** Times the dice, by how many utilities the owner has. */
export const UTILITY_FACTOR = [4, 10] as const;

/* Trades and auctions */
export const MAX_PROPOSALS = 3;
export const BID_RAISES = [10, 50, 100] as const;
/** Part of the winning bid for whoever landed there and declined, unless they win it themselves. */
export const AUCTION_COMMISSION_PERCENT = 20;
export const AUCTION_MS = 15_000;
/** A bid brings the clock back up to this. */
export const AUCTION_BID_MS = 6_000;

/* Choosing the pieces */
/** `Seat.token` is an index here. `a`: the word takes "a" in Portuguese. */
export const TOKENS = [
  { id: "cartola", name: "Cartola", a: true },
  { id: "carrinho", name: "Carrinho", a: false },
  { id: "bola", name: "Bola", a: true },
  { id: "violao", name: "Violão", a: false },
  { id: "cafeteira", name: "Cafeteira", a: true },
  { id: "coco", name: "Coco", a: false },
  { id: "tucano", name: "Tucano", a: false },
  { id: "lambreta", name: "Lambreta", a: true },
  { id: "abacaxi", name: "Abacaxi", a: false },
  { id: "maleta", name: "Maleta", a: true },
  { id: "galocha", name: "Galocha", a: true },
  { id: "patins", name: "Patins", a: false },
] as const;
export const PICK_MS = 30_000;
/** Everybody sees who took what. */
export const PICK_DONE_MS = 2_500;

/* Decision clocks */
export const ROLL_MS = 45_000;
export const JAIL_MS = 45_000;
export const BUY_MS = 45_000;
export const TRADE_MS = 45_000;
export const FREE_MS = 60_000;
export const DEBT_MS = 90_000;
/** Any decision of a disconnected player. */
export const DROPPED_MS = 10_000;

/* Animations: the phones only unlock after them */
export const ORDER_MS = 6_000;
/** The 3D dice (1.4 s) land and there is still a moment to read them. */
export const REVEAL_MS = 2_200;
export const STEP_MS = 230;
/** Longest walk (cards may cross the whole board). */
export const WALK_MAX_MS = 4_000;
/** Pause between the pawn landing and its effect. */
export const LAND_MS = 500;
export const CARD_MS = 4_500;
export const ARREST_MS = 2_500;
export const AUCTION_RESULT_MS = 2_000;
export const FINAL_MS = 15_000;

/** Ms per space of a walk, the same on the server and on the screens. */
export const walkStepMs = (spaces: number): number => Math.min(STEP_MS, WALK_MAX_MS / Math.max(1, spaces));

export const LOG_SIZE = 12;

export const auctionCommission = (price: number): number => Math.floor((price * AUCTION_COMMISSION_PERCENT) / 100);

/* Bots */
export const BOT_MIN_MS = 900;
export const BOT_MAX_MS = 2_000;
/** Bots let people choose their piece first. */
export const BOT_PICK_MIN_MS = 3_500;
export const BOT_PICK_MAX_MS = 9_000;
export const BOT_BID_MIN_MS = 900;
export const BOT_BID_MAX_MS = 3_200;
/** Cash a bot tries to keep. */
export const BOT_RESERVE = 200;
