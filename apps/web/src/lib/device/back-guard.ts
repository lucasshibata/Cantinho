"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const GUARD = "pgBackGuard";

const onGuard = (): boolean =>
  (window.history.state as Record<string, unknown> | null)?.[GUARD] === true;
/** Same address, one entry ahead: going back only leaves this entry, and the page stays. */
const pushGuard = (): void => window.history.pushState({ [GUARD]: true }, "");

/**
 * While `active`, the back button (or gesture) of the phone does not leave the page: `asked` turns
 * true, for the screen to ask. Browsers may ignore the guard while nobody has touched the page yet.
 */
export function useBackGuard(active: boolean): { asked: boolean; dismiss: () => void } {
  const [asked, setAsked] = useState(false);
  const armed = useRef(false);

  useEffect(() => {
    if (!active) {
      // Takes the extra entry out, so that going back works at once on the next screen.
      if (armed.current && onGuard()) window.history.back();
      armed.current = false;
      return;
    }
    if (!onGuard()) pushGuard();
    armed.current = true;
    const onPop = () => {
      if (onGuard()) return;
      pushGuard();
      setAsked(true);
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      setAsked(false);
    };
  }, [active]);

  const dismiss = useCallback(() => setAsked(false), []);
  return { asked, dismiss };
}
