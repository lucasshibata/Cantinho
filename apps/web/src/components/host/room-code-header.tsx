"use client";

import { Icon, RoomCodeBadge } from "@party-games/ui";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState } from "react";
import { useIsClient } from "@/lib/device/use-is-client";
import { buildJoinUrl, displayUrl, isLocalOrigin, resolvePublicUrl } from "@/lib/realtime/urls";
import { MENU_SOUNDS } from "@/lib/menu-sounds";
import { playClip } from "@/lib/sound";
import { strings } from "@/lib/strings";

/** Room code (centered in the host header) with a button that opens the QR code in a dialog. */
export function RoomCodeHeader({ code }: { code: string }) {
  const [open, setOpen] = useState(false);
  const show = () => {
    playClip(MENU_SOUNDS.open);
    setOpen(true);
  };
  const close = () => {
    playClip(MENU_SOUNDS.tap);
    setOpen(false);
  };
  const isClient = useIsClient();
  const openerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const publicUrl = isClient
    ? resolvePublicUrl(process.env.NEXT_PUBLIC_PUBLIC_URL, window.location.origin)
    : null;
  const joinUrl = publicUrl ? buildJoinUrl(publicUrl, code) : null;
  const showLocalHint = publicUrl !== null && isLocalOrigin(publicUrl);

  useEffect(() => {
    if (!open) return;
    const opener = openerRef.current;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      playClip(MENU_SOUNDS.tap);
      setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [open]);

  return (
    <div className="flex items-center gap-[0.75rem]">
      <RoomCodeBadge code={code} className="mr-[0.5rem] gap-[0.4rem] [&>span]:h-[3.5rem] [&>span]:w-[3.25rem] [&>span]:text-[2.25rem]" />
      <button
        ref={openerRef}
        type="button"
        onClick={show}
        aria-label={strings.host.showQr}
        aria-haspopup="dialog"
        title={strings.host.showQr}
        className="animate-attention flex h-[3.25rem] w-[3.25rem] cursor-pointer items-center justify-center rounded-xl bg-ink-2/85 text-[1.75rem] text-white ring-2 ring-white/30 backdrop-blur-sm transition-transform duration-150 hover:scale-110 hover:bg-ink-3 hover:ring-pop-yellow active:scale-95 focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300"
      >
        <Icon name="qr" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-[1rem] backdrop-blur-sm"
          onClick={close}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={strings.host.qrTitle}
            onClick={(event) => event.stopPropagation()}
            className="animate-pop-in flex max-h-full w-full max-w-[34rem] flex-col items-center gap-[1rem] overflow-y-auto rounded-[2rem] bg-ink-2 p-[1.5rem] text-center ring-4 ring-pop-pink"
          >
            <div className="flex w-full items-center justify-between gap-[1rem]">
              <h2 className="text-[1.75rem] font-black">{strings.host.qrTitle}</h2>
              <button
                ref={closeRef}
                type="button"
                onClick={close}
                aria-label={strings.host.closeDialog}
                className="flex h-[2.75rem] w-[2.75rem] items-center justify-center rounded-xl bg-ink-3 text-[1.5rem] ring-2 ring-white/30 hover:bg-ink focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300"
              >
                <Icon name="close" />
              </button>
            </div>
            {joinUrl && (
              <div className="rounded-[1.25rem] bg-white p-[0.75rem]">
                <QRCodeSVG
                  value={joinUrl}
                  size={256}
                  level="M"
                  className="h-[min(18rem,50vh)] w-[min(18rem,50vh)]"
                />
              </div>
            )}
            <div>
              <p className="text-[1.1rem] text-white/85">{strings.host.joinAt}</p>
              <p className="break-all text-[1.5rem] font-black text-pop-cyan">
                {publicUrl ? displayUrl(publicUrl) : "…"}
              </p>
              <p className="text-[1rem] text-white/80">{strings.host.orScan}</p>
            </div>
            {showLocalHint && (
              <p className="rounded-xl bg-pop-yellow/15 p-[0.75rem] text-[0.95rem] text-pop-yellow">
                {strings.host.localhostHint}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
