/** Optional haptic feedback (Android only; iOS Safari has no Vibration API). */
export function vibrate(pattern: number | number[] = 30): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* ignore */
  }
}
