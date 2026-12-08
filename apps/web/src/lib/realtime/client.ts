import { Client } from "@colyseus/sdk";
import { resolveRealtimeUrl } from "./urls";

let client: Client | null = null;

/** Browser-only singleton of the Colyseus client. */
export function getClient(): Client {
  if (typeof window === "undefined") throw new Error("getClient() is browser-only");
  client ??= new Client(resolveRealtimeUrl(process.env.NEXT_PUBLIC_REALTIME_URL, window.location));
  return client;
}
