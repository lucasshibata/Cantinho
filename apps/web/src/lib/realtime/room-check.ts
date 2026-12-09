import { resolveRealtimeHttpUrl, resolveRealtimeUrl } from "./urls";

export type RoomCheck = "exists" | "missing" | "unreachable";

/** Asks the server whether a room code is open before the player goes to the join screen. */
export async function checkRoom(code: string): Promise<RoomCheck> {
  try {
    const base = resolveRealtimeHttpUrl(resolveRealtimeUrl(process.env.NEXT_PUBLIC_REALTIME_URL, window.location));
    const response = await fetch(`${base}/rooms/${encodeURIComponent(code)}`);
    if (!response.ok) return "unreachable";
    const body = (await response.json()) as { exists?: unknown };
    return body.exists === true ? "exists" : "missing";
  } catch {
    return "unreachable";
  }
}
