import { T } from "@/components/i18n/lang-provider";
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
import { BusinessBuilder } from "@/components/org/business-builder";
import { OrganizationFields } from "@/components/org/organization-fields";
import { CountUp } from "@/components/ui/count-up";
import { cn } from "@/lib/cn";
import { ROLE_LABELS } from "@/lib/permissions";
import type { OrganizationPulse, OrganizationSummary } from "@/modules/organizations/queries";

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

type NextStep = { label: string; href: string; icon: IconName; tone: "late" | "act" | "calm" };

function nextStep(org: OrganizationSummary, p: OrganizationPulse): NextStep {
  const base = `/o/${org.id}`;
  if (p.overdue) return { label: `Chase ${plural(p.overdue, "overdue invoice", "overdue invoices")}`, href: `${base}/invoices?status=overdue`, icon: "receipt", tone: "late" };
  if (p.newLeads) return { label: `Reply to ${plural(p.newLeads, "new inquiry", "new inquiries")}`, href: `${base}/leads`, icon: "leads", tone: "act" };
  if (p.quotesOut) return { label: `${plural(p.quotesOut, "quote", "quotes")} waiting on customers`, href: `${base}/quotes?status=sent`, icon: "clock", tone: "calm" };
  return { label: "All caught up. Send a quote", href: `${base}/quotes/new`, icon: "quote", tone: "calm" };
}

export function BusinessTile({ org, pulse }: { org: OrganizationSummary; pulse: OrganizationPulse }) {
  const step = nextStep(org, pulse);
  const city = org.timezone.split("/").pop()?.replaceAll("_", " ") ?? org.timezone;
  return (
    <article className="spotlight lift relative flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
      <div className="flex items-center gap-4 p-5">
        <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 via-brand-500 to-plum-500 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_8px_18px_-8px_rgb(16_185_129/0.7)] font-display text-2xl">
          {org.name.trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-xl leading-tight">
            <Link href={`/o/${org.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
              {org.name}
            </Link>
          </h2>
          <p className="mt-0.5 truncate text-sm text-ink-soft">
            {org.currencyCode} · {city}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-line bg-muted/60 px-2.5 py-0.5 text-xs font-medium text-ink-soft">
          {ROLE_LABELS[org.role]}
        </span>
      </div>
      <dl className="grid grid-cols-3 border-y border-line">
        <Stat label="New leads" value={<CountUp value={pulse.newLeads} />} />
        <Stat label="Quotes out" value={<CountUp value={pulse.quotesOutMinor} currency={org.currencyCode} compact />} border />
        <Stat label="Unpaid" value={<CountUp value={pulse.unpaidMinor} currency={org.currencyCode} compact />} border />
      </dl>
      <Link
        href={step.href}
        className={cn(
          "relative z-10 mt-auto flex min-h-14 items-center gap-3 px-5 text-sm font-medium transition-colors",
          step.tone === "late" ? "bg-brick-50 text-brick-700 hover:bg-brick-100" : step.tone === "act" ? "bg-brand-50 text-brand-800 hover:bg-brand-100" : "text-ink-soft hover:bg-muted hover:text-ink",
        )}
      >
        <Icon name={step.icon} className="h-4 w-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate">{step.label}</span>
        <Icon name="arrowRight" className="h-4 w-4 shrink-0" />
      </Link>
    </article>
  );
}

function Stat({ label, value, border }: { label: string; value: ReactNode; border?: boolean }) {
  return (
    <div className={cn("min-w-0 px-4 py-3.5", border && "border-l border-line")}>
      <dt className="truncate text-xs text-ink-soft">{label}</dt>
      <dd className="mt-1 truncate font-display text-[22px] leading-none tabular-nums sm:text-2xl">{value}</dd>
    </div>
  );
}

export function FirstBusiness({ firstName }: { firstName: string | null }) {
  const lines = ["Let's build", "your business."];
  return (
    <>
      <header>
        <p className="font-mono text-xs tracking-[0.2em] text-ink-soft uppercase">{firstName ? `Welcome, ${firstName}` : "Welcome"}</p>
        <h1 aria-label={lines.join(" ")} className="mt-2 text-[40px] leading-[1.04] sm:text-6xl lg:text-7xl">
          {lines.map((line, i) => (
            <span key={line} aria-hidden className="block">
              <span className={`build-word pb-[0.08em] ${i === 1 ? "text-glow-dark" : ""}`} style={{ "--d": 80 + i * 160 } as CSSProperties}>
                {line}
              </span>
            </span>
          ))}
        </h1>
        <p className="mt-4 max-w-xl text-[15px] text-ink-soft">
          <T>Name it, pick your currency and you&apos;re live: inquiries, quotes and invoices in one place. Watch it come together as you type.</T>
        </p>
      </header>
      <div className="mt-8">
        <BusinessBuilder fields={<OrganizationFields />} />
      </div>
      <p className="mt-8 text-sm text-ink-soft">
        <T>Invited by a colleague? Open the invitation link they sent you and you&apos;ll join their business instead.</T>
      </p>
    </>
  );
}
