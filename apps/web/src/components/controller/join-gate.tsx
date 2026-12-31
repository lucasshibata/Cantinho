"use client";

import type { PlayerSnapshot } from "@party-games/protocol";
import { useEffect, useState } from "react";
import { LoadingScreen } from "@/components/shared/loading-screen";
import { checkRoom } from "@/lib/realtime/room-check";
import { leaveToHome, type RoomSession } from "@/lib/realtime/session";
import { strings } from "@/lib/strings";
import { JoinForm } from "./join-form";

/** While the server doesn't answer (restarting, or asleep on the free plan). */
const RETRY_MS = 4000;

/**
 * The join form, only for a room that exists: an old link (or a tab left open while the server
 * restarted) goes to the landing page. Without an answer the form shows up and the check goes on.
 * Checked again when the screen comes back, since the room may be gone by then.
 */
export function JoinGate(props: { code: string; session: RoomSession<PlayerSnapshot> }) {
  const { code } = props;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let latest = 0;
    const check = async () => {
      clearTimeout(timer);
      const id = ++latest;
      const result = await checkRoom(code);
      if (!active || id !== latest) return;
      if (result === "missing") {
        void leaveToHome();
        return;
      }
      setReady(true);
      if (result === "unreachable") timer = setTimeout(() => void check(), RETRY_MS);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    void check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [code]);

  return ready ? <JoinForm {...props} /> : <LoadingScreen label={strings.connection.connecting} />;
}
