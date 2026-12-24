"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { makeRequestId, nextRequest, type PendingRequest } from "./controller-logic";
import type { Command, Input } from "./types";

/** Buttons unlock by themselves after this, so a lost message never traps the player. */
const UNLOCK_MS = 1_500;

export interface Sender {
  /** Ignored while the previous command has no answer. */
  send(command: Command): void;
  locked: boolean;
}

/**
 * One `reqId` per intention. `signature` is the part of the view that the answer changes: when it
 * does, the buttons unlock and the next command gets a new id.
 */
export function useRequestId(signature: string, sendInput: (input: Input) => void): Sender {
  const pending = useRef<PendingRequest | null>(null);
  const lock = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [locked, setLocked] = useState<string | null>(null);

  useEffect(() => {
    // The server answered (or the game moved on).
    pending.current = null;
    lock.current = null;
    setLocked(null);
  }, [signature]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const send = useCallback(
    (command: Command) => {
      if (lock.current === signature) return;
      const request = nextRequest(pending.current, command, makeRequestId);
      pending.current = request;
      lock.current = signature;
      setLocked(signature);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        lock.current = null;
        setLocked(null);
      }, UNLOCK_MS);
      sendInput({ ...command, reqId: request.reqId });
    },
    [signature, sendInput],
  );

  return { send, locked: locked === signature };
}
