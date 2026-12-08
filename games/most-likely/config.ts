/** Every tunable rule of "Quem é mais provável…" lives here. */
export const CONFIG = {
  rounds: 6,
  votingMs: 20_000,
  revealMs: 7_000,
  finalMs: 5_000,
  /** Points for a voter who picked a most-voted player ("votou com a maioria"). */
  majorityPoints: 100,
  /** Points for each most-voted player. */
  electedPoints: 50,
  /** The game ends early when fewer participants than this remain. */
  minParticipants: 2,
  maxIdLength: 64,
} as const;
