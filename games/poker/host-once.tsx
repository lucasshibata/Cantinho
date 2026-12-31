import { useState, type CSSProperties, type ReactNode } from "react";

/**
 * An entrance animation decided when the element appears. Later views may change what led to it
 * (the runout ends, somebody leaves), and that must not play it again.
 */
export function Once({
  animation,
  delayMs = 0,
  offset,
  className = "",
  children,
}: {
  /** Class of the keyframes; null: appears still. */
  animation: string | null;
  delayMs?: number;
  /** `--dx`/`--dy` of a flight. */
  offset?: CSSProperties;
  className?: string;
  children: ReactNode;
}) {
  const [first] = useState(() => ({
    animation,
    style: animation ? { ...offset, animationDelay: `${delayMs}ms` } : undefined,
  }));
  return (
    <span className={`block ${first.animation ?? ""} ${className}`} style={first.style}>
      {children}
    </span>
  );
}
