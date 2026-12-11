"use client";

import { ROOM_CODE_LENGTH } from "@party-games/protocol";
import { BigButton } from "@party-games/ui";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { checkRoom } from "@/lib/realtime/room-check";
import { parseRoomCodeInput } from "@/lib/realtime/room-code-input";
import { strings } from "@/lib/strings";

export function JoinByCodeForm() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [message, setMessage] = useState<string>(strings.landing.invalidCode);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const parsed = parseRoomCodeInput(value);
    if (!parsed.ok) {
      setMessage(strings.landing.invalidCode);
      setInvalid(true);
      return;
    }
    setBusy(true);
    const result = await checkRoom(parsed.code);
    setBusy(false);
    if (result === "missing") {
      setMessage(strings.landing.roomNotFound);
      setInvalid(true);
      return;
    }
    // "unreachable": let the join screen show the connection problem itself.
    router.push(`/j/${parsed.code}`);
  };

  return (
    <form onSubmit={onSubmit} className="flex w-full flex-col gap-3" noValidate>
      <label
        htmlFor="room-code"
        className="text-sm font-bold uppercase tracking-widest text-white/85"
      >
        {strings.landing.codeLabel}
      </label>
      <input
        id="room-code"
        value={value}
        onChange={(event) => {
          setValue(event.target.value.toUpperCase());
          setInvalid(false);
        }}
        maxLength={ROOM_CODE_LENGTH + 2}
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        inputMode="text"
        placeholder={strings.landing.codePlaceholder}
        aria-invalid={invalid}
        aria-describedby={invalid ? "room-code-error" : undefined}
        className="w-full rounded-2xl border-4 border-white/20 bg-ink-2 px-4 py-4 text-center text-4xl font-black uppercase tracking-[0.25em] text-pop-yellow placeholder:text-white/20 focus:border-pop-cyan focus:outline-none"
      />
      {invalid && (
        <p id="room-code-error" role="alert" className="text-center font-bold text-rose-300">
          {message}
        </p>
      )}
      <BigButton type="submit" disabled={busy}>
        {busy ? strings.controller.joining : strings.landing.join}
      </BigButton>
    </form>
  );
}
