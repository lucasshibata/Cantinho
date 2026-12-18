export type LogFields = Record<string, string | number | boolean | null | undefined>;

/** Builds the stable log line: `[room ABCDEF] event key=value ...` (no names, keys or tokens). */
export function formatRoomLog(code: string, event: string, fields: LogFields = {}): string {
  const parts = Object.entries(fields)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => `${key}=${String(value)}`);
  return [`[room ${code}] ${event}`, ...parts].join(" ");
}

/** Connection log for reading in the host's logs. Silent under Vitest. */
export function logRoom(code: string, event: string, fields?: LogFields): void {
  if (process.env.VITEST) return;
  console.log(formatRoomLog(code, event, fields));
}
