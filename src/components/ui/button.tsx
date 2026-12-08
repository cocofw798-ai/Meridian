import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "accent" | "onDark";
type Size = "md" | "sm";

const base =
  "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 " +
  "active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-60 select-none whitespace-nowrap";

const variants: Record<Variant, string> = {
  primary: "bg-chrome text-white shadow-sm hover:bg-black",
  secondary: "border border-line bg-surface text-ink shadow-card hover:bg-muted",
  ghost: "text-ink-soft hover:bg-muted hover:text-ink",
  danger: "border border-red-200 bg-surface text-red-700 hover:bg-red-50",
  /** Emerald call to action, for dark backgrounds. */
  accent: "bg-brand-500 text-chrome shadow-sm hover:bg-brand-400",
  /** Quiet outlined button for dark backgrounds. */
  onDark: "border border-white/20 text-white hover:bg-white/10",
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
