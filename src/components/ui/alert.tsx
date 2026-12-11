import { tx } from "@/components/i18n/tx";
import { cn } from "@/lib/cn";

export function Alert({ tone, children }: { tone: "error" | "success" | "info"; children: React.ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-xl border px-3.5 py-3 text-sm",
        tone === "error" && "border-red-200 bg-red-50 text-red-800",
        tone === "success" && "border-emerald-200 bg-emerald-50 text-emerald-900",
        tone === "info" && "border-line bg-muted text-ink",
      )}
    >
      {tx(children)}
    </div>
  );
}
