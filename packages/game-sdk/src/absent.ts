/**
 * How long a turn-based game waits for a disconnected human whose turn it is before the bot
 * brain plays for them. Phones drop for a few seconds all the time (lock screen, network
 * switch), so every turn-based game uses this same grace period.
 */
export const ABSENT_GRACE_MS = 20_000;

/** Who the table is waiting on, as sent in the host view (`inMs` is a duration, not a timestamp). */
export interface AbsentTurn {
  playerId: string;
  name: string;
  /** Ms until the autopilot takes over; 0 when it already has. */
  inMs: number;
}

/** Ms left of the grace period for someone gone since `since` (0 when it is over). */
export function graceRemainingMs(since: number, now: number, graceMs = ABSENT_GRACE_MS): number {
  return Math.max(0, since + graceMs - now);
}
