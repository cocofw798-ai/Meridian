import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "accent" | "signal" | "onDark";
type Size = "md" | "sm";

// Outlined blocks with a hard shadow: they step up under the pointer and
// press flat when tapped. Motion is transform and shadow only.
const base =
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold select-none whitespace-nowrap " +
  "transition-[transform,box-shadow,background-color,color] duration-150 ease-[cubic-bezier(.2,.8,.2,1)] " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink " +
  "disabled:cursor-not-allowed disabled:opacity-60";

const block =
  "border-2 border-ink shadow-hard hover:-translate-x-px hover:-translate-y-px hover:shadow-[4px_4px_0_0_var(--color-ink)] " +
  "active:translate-x-[3px] active:translate-y-[3px] active:shadow-none " +
  "disabled:translate-x-0 disabled:translate-y-0 disabled:shadow-hard";

const variants: Record<Variant, string> = {
  primary: `${block} bg-primary text-primary-ink`,
  secondary: `${block} bg-surface text-ink hover:bg-signal-soft`,
  ghost: "text-ink-soft hover:bg-ink/5 hover:text-ink active:bg-ink/10",
  danger: `${block} bg-surface text-brick-700 hover:bg-brick-50`,
  /** Green: money coming in ("Mark paid"). */
  accent: `${block} bg-brand-500 text-ink`,
  /** Signal yellow: the one big call to action on a screen. */
  signal: `${block} bg-signal text-ink`,
  /** Outlined button for dark backgrounds. */
  onDark:
    "border-2 border-white text-white shadow-[3px_3px_0_0_var(--color-signal)] hover:-translate-x-px hover:-translate-y-px " +
    "hover:shadow-[4px_4px_0_0_var(--color-signal)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none",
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
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />;
}
