import type { ClientMessagePayloads, ClientMessageType } from "@party-games/protocol";

export interface SendTarget {
  send(type: string, payload?: unknown): void;
}

/** The only way the app sends messages: type and payload are tied to the protocol. */
export function sendMessage<T extends ClientMessageType>(
  target: SendTarget,
  type: T,
  payload: ClientMessagePayloads[T],
): void {
  target.send(type, payload);
}
