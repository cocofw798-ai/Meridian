import Link from "next/link";
import type { ComponentProps } from "react";
import { tx } from "@/components/i18n/tx";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "accent" | "signal" | "onDark" | "glass";
type Size = "md" | "sm";

// Solid buttons carry a faint top highlight and a soft shadow; they lift a
// hair under the pointer and settle when pressed.
const base =
  "relative inline-flex items-center justify-center gap-2 rounded-xl font-medium select-none whitespace-nowrap " +
  "transition-[transform,box-shadow,background-color,color,border-color] duration-200 ease-[cubic-bezier(.22,1,.36,1)] " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 " +
  "active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100";

const solid = "shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(9_9_11/0.2),0_4px_12px_-4px_rgb(9_9_11/0.25)] hover:-translate-y-px";

const variants: Record<Variant, string> = {
  primary: `${solid} bg-primary text-primary-ink hover:bg-primary-hover`,
  secondary: "border border-line bg-surface text-ink shadow-soft-sm hover:border-ink/20 hover:bg-muted/60",
  ghost: "text-ink-soft hover:bg-ink/5 hover:text-ink active:bg-ink/10",
  danger: "border border-brick-200 bg-surface text-brick-700 shadow-soft-sm hover:bg-brick-50",
  /** Green: money coming in ("Mark paid"). */
  accent: `${solid} bg-brand-600 text-white hover:brightness-95`,
  /** The one big call to action on a screen: black with an indigo glow. */
  signal: `${solid} bg-primary text-primary-ink hover:bg-primary-hover hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_8px_24px_-6px_rgb(99_102_241/0.55)]`,
  /** For dark backgrounds: a white button. */
  onDark: "bg-white text-zinc-950 shadow-[0_8px_30px_-8px_rgb(255_255_255/0.35)] hover:-translate-y-px hover:bg-zinc-100",
  /** Quiet see-through button for dark backgrounds. */
  glass: "border border-white/15 bg-white/5 text-white backdrop-blur hover:border-white/25 hover:bg-white/10",
};

// Minimum 44px tall on touch screens for comfortable tapping.
const sizes: Record<Size, string> = {
  md: "min-h-11 px-4 text-[15px] sm:text-sm",
  sm: "min-h-9 px-3 text-sm",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  children,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return (
    <button type={type} className={buttonClasses(variant, size, className)} {...props}>
      {tx(children)}
    </button>
  );
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return (
    <Link className={buttonClasses(variant, size, className)} {...props}>
      {tx(children)}
    </Link>
  );
}
