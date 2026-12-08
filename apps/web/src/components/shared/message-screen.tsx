import type { ReactNode } from "react";

export interface MessageScreenProps {
  emoji: string;
  title: string;
  body?: string;
  children?: ReactNode;
}

/** Centered terminal-style screen (closed room, kicked, invalid code...). */
export function MessageScreen({ emoji, title, body, children }: MessageScreenProps) {
  return (
    <main className="safe-area flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
      <div className="text-7xl" aria-hidden="true">
        {emoji}
      </div>
      <h1 className="title-pop text-4xl sm:text-5xl">{title}</h1>
      {body && <p className="max-w-md text-lg text-white/70">{body}</p>}
      <div className="mt-2 flex w-full max-w-xs flex-col gap-3">{children}</div>
    </main>
  );
}
