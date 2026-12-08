"use client";

import { ROOM_CODE_LENGTH } from "@party-games/protocol";
import { BigButton } from "@party-games/ui";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { parseRoomCodeInput } from "@/lib/realtime/room-code-input";
import { strings } from "@/lib/strings";

export function JoinByCodeForm() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = parseRoomCodeInput(value);
    if (!parsed.ok) {
      setInvalid(true);
      return;
    }
    router.push(`/j/${parsed.code}`);
  };

  return (
    <form onSubmit={onSubmit} className="flex w-full flex-col gap-3" noValidate>
      <label
        htmlFor="room-code"
        className="text-sm font-bold uppercase tracking-widest text-white/70"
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
        className="w-full rounded-2xl border-4 border-white/20 bg-ink-2 px-4 py-4 text-center text-4xl font-black uppercase tracking-[0.4em] text-pop-yellow placeholder:text-white/20 focus:border-pop-cyan focus:outline-none"
      />
      {invalid && (
        <p id="room-code-error" role="alert" className="text-center font-bold text-rose-300">
          {strings.landing.invalidCode}
        </p>
      )}
      <BigButton type="submit">{strings.landing.join}</BigButton>
    </form>
  );
}
