"use client";

import type { ButtonHTMLAttributes } from "react";
import { cn } from "./cn";

type Variant = "primary" | "secondary" | "danger" | "ghost";

const variants: Record<Variant, string> = {
  primary: "bg-violet-500 text-white shadow-[0_6px_0_0_#5b21b6] active:shadow-none",
  secondary: "bg-ink-2/85 text-white ring-2 ring-white/30 backdrop-blur-sm shadow-[0_6px_0_0_rgba(0,0,0,0.35)] active:shadow-none",
  danger: "bg-rose-500 text-white shadow-[0_6px_0_0_#9f1239] active:shadow-none",
  ghost: "bg-ink/60 text-white ring-1 ring-white/25 backdrop-blur-sm hover:bg-ink/80",
};

export interface BigButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  /** Fills the parent width (default true: controllers are mobile-first). */
  block?: boolean;
}

/** Large, thumb-friendly button for controllers and host menus. */
export function BigButton({
  variant = "primary",
  block = true,
  className,
  type = "button",
  ...props
}: BigButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "min-h-14 select-none rounded-2xl px-6 py-4 text-xl font-extrabold tracking-wide",
        "transition-transform active:translate-y-1.5 disabled:cursor-not-allowed disabled:opacity-40",
        "focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-amber-300",
        block && "w-full",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}
