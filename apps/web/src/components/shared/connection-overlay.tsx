import { strings } from "@/lib/strings";

/** Full-screen veil shown while the socket is down and we keep retrying. */
export function ConnectionOverlay() {
  return (
    <div
      role="alert"
      className="safe-area fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-ink/90 text-center backdrop-blur-sm"
    >
      <div className="h-14 w-14 animate-spin rounded-full border-8 border-white/20 border-t-pop-yellow" />
      <p className="title-pop text-4xl">{strings.connection.reconnecting}</p>
      <p className="max-w-sm px-6 text-lg text-white/70">{strings.connection.reconnectingHint}</p>
    </div>
  );
}
