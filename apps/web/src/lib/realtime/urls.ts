import { DEFAULT_REALTIME_PORT, DEFAULT_WEB_PORT } from "@party-games/protocol";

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
 * An env value starting with `/` is a path on the page's own origin (reverse proxy,
 * e.g. `pnpm dev:https`), which keeps a single origin and certificate.
 */
export function resolveRealtimeUrl(envUrl: string | undefined, location?: LocationLike): string {
  const fromEnv = clean(envUrl)?.replace(/\/+$/, "");
  const scheme = location?.protocol === "https:" ? "wss" : "ws";
  if (fromEnv?.startsWith("/")) {
    const host = location ? new URL(location.origin).host : `localhost:${DEFAULT_WEB_PORT}`;
    return `${scheme}://${host}${fromEnv}`;
  }
  if (fromEnv) return fromEnv;
  if (!location) return `ws://localhost:${DEFAULT_REALTIME_PORT}`;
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

/** HTTP base URL of the realtime server (same host as the WebSocket URL). */
export function resolveRealtimeHttpUrl(wsUrl: string): string {
  return wsUrl.replace(/^ws(s?):/, "http$1:");
}
