"use client";

import { BigButton, Icon } from "@party-games/ui";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LoadingScreen } from "@/components/shared/loading-screen";
import { MessageScreen } from "@/components/shared/message-screen";
import { createHostRoom } from "@/lib/realtime/session";
import { strings } from "@/lib/strings";
import Link from "next/link";

/** Creates a room and replaces the URL with /host/<CODE>; the session object is kept in memory. */
export function NewRoom() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  const create = useCallback(() => {
    setFailed(false);
    createHostRoom()
      .then((code) => router.replace(`/host/${code}`))
      .catch(() => setFailed(true));
  }, [router]);

  useEffect(() => {
    // Strict mode runs effects twice in dev; never create two rooms.
    if (started.current) return;
    started.current = true;
    create();
  }, [create]);

  if (failed) {
    return (
      <MessageScreen icon={<Icon name="plug" />} title={strings.host.createFailed}>
        <BigButton
          onClick={() => {
            started.current = true;
            create();
          }}
        >
          {strings.host.retry}
        </BigButton>
        <Link href="/" className="text-center font-bold text-white/70 underline">
          {strings.closed.home}
        </Link>
      </MessageScreen>
    );
  }
  return <LoadingScreen label={strings.host.creating} />;
}
