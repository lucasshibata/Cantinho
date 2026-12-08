import { DEFAULT_REALTIME_PORT } from "@party-games/protocol";

export interface LocationLike {
  protocol: string;
  hostname: string;
  origin: string;
}

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]", "::1", "0.0.0.0"]);

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * WebSocket URL of the realtime server: explicit env value first, otherwise
 * `ws(s)://<page hostname>:2567` so phones on the LAN reach the dev PC.
 */
export function resolveRealtimeUrl(envUrl: string | undefined, location?: LocationLike): string {
  const fromEnv = clean(envUrl);
  if (fromEnv) return fromEnv.replace(/\/+$/, "");
  if (!location) return `ws://localhost:${DEFAULT_REALTIME_PORT}`;
  const scheme = location.protocol === "https:" ? "wss" : "ws";
  return `${scheme}://${location.hostname}:${DEFAULT_REALTIME_PORT}`;
}

/** Base URL that phones should open (used in the QR code). No trailing slash. */
export function resolvePublicUrl(envUrl: string | undefined, origin: string): string {
  return (clean(envUrl) ?? origin).replace(/\/+$/, "");
}

/** True when the URL points to this machine only (phones cannot reach it). */
export function isLocalOrigin(url: string): boolean {
  try {
    return LOCAL_HOSTNAMES.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

export function buildJoinUrl(publicUrl: string, code: string): string {
  return `${publicUrl}/j/${code}`;
}

/** Human-friendly version of a URL (without scheme) for the join instructions. */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//, "");
}
