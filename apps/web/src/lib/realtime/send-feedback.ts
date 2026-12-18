/** At most one "no connection" toast per this many ms. */
export const SEND_FAILED_TOAST_INTERVAL_MS = 3000;

/** True when a failed send should show the toast now (throttle by the last time one was shown). */
export function shouldToastSendFailure(
  now: number,
  lastToastAt: number | null,
  intervalMs: number = SEND_FAILED_TOAST_INTERVAL_MS,
): boolean {
  return lastToastAt === null || now - lastToastAt >= intervalMs;
}
