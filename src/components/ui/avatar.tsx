import { cn } from "@/lib/cn";

const TONES = [
  "bg-brand-100 text-brand-800",
  "bg-clay-100 text-clay-800",
  "bg-saffron-100 text-saffron-800",
  "bg-plum-100 text-plum-800",
  "bg-brand-200 text-brand-900",
  "bg-clay-200 text-clay-900",
  "bg-saffron-200 text-saffron-900",
  "bg-plum-200 text-plum-900",
];

function initials(name: string) {
  const parts = name.trim().split(/[\s@._-]+/).filter(Boolean);
  const letters = parts.length >= 2 ? parts[0][0] + parts[1][0] : (parts[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

function toneFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return TONES[h % TONES.length];
}

/** Initials avatar with a stable colour per name. */
export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-semibold",
        size === "sm" && "h-8 w-8 text-xs",
        size === "md" && "h-10 w-10 text-sm",
        size === "lg" && "h-14 w-14 text-lg",
        toneFor(name),
      )}
    >
      {initials(name)}
    </span>
  );
}
