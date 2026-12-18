import Link from "next/link";
import type { ReactNode } from "react";
import { ChasePanel, type ChaseInput } from "@/components/documents/chase-panel";
import { MoneySummary, type Segment } from "@/components/docs/money-summary";
import { T } from "@/components/i18n/lang-provider";
import { Icon, type IconName } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/money";
import { stagger } from "@/lib/motion";
import { whatsappUrl } from "@/lib/whatsapp";
import type { CustomerProfile, TimelineItem } from "@/modules/contacts/profile";
import { INVOICE_STATUS_META, invoiceNumber, type InvoiceDisplayStatus } from "@/modules/invoices/status";
import { JOB_STATUS_META, type JobStatusKey } from "@/modules/jobs/status";
import { QUOTE_STATUS_META, quoteNumber } from "@/modules/quotes/status";
import type { QuoteStatus } from "@/lib/types";

export type CustomerProfileData = {
  orgId: string;
  /** Where the back link and document links go ("/o/<org>" or "/demo"). */
  base: string;
  name: string;
  email: string | null;
  phone: string | null;
  since: string;
  currency: string;
  timeZone: string;
  profile: CustomerProfile;
  /** Ready reminder for the thing most worth chasing; null hides the card. */
  chase: ChaseInput | null;
  newQuoteHref: string | null;
  newInvoiceHref: string | null;
  newJobHref: string | null;
  demo?: boolean;
};

const KIND_ICON: Record<TimelineItem["kind"], IconName> = { quote: "quote", invoice: "receipt", credit: "receipt", job: "briefcase" };
const KIND_PATH: Record<TimelineItem["kind"], string> = { quote: "quotes", invoice: "invoices", credit: "invoices", job: "jobs" };

function badgeFor(item: TimelineItem) {
  if (item.kind === "job") return JOB_STATUS_META[item.status as JobStatusKey];
  if (item.kind === "quote") return QUOTE_STATUS_META[item.status as QuoteStatus];
  return INVOICE_STATUS_META[item.status as InvoiceDisplayStatus];
}

function shortDate(iso: string, timeZone: string) {
  return new Date(iso).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric", timeZone });
}

function QuickAction({ href, icon, label, external }: { href: string; icon: IconName; label: string; external?: boolean }) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-medium shadow-soft-sm transition-colors hover:bg-muted/60"
    >
      <Icon name={icon} className="h-4 w-4 text-brand-600" /> <T>{label}</T>
    </a>
  );
}

function History({ d }: { d: CustomerProfileData }) {
  const items = d.profile.timeline;
  const first = d.name.trim().split(/\s+/)[0] || d.name;
  return (
    <Card className="overflow-hidden" id="history">
      <div className="flex items-baseline justify-between gap-3 px-4 pt-4 pb-3 sm:px-5">
        <h2 className="font-display text-lg tracking-tight">
          <T vars={{ name: first }}>{"Everything with {name}"}</T>
        </h2>
        <span className="text-xs text-ink-faint tabular-nums">
          <T vars={{ n: items.length }}>{items.length === 1 ? "{n} item" : "{n} items"}</T>
        </span>
      </div>
      {items.length ? (
        <ol className="relative border-t border-line/70">
          <span aria-hidden className="absolute top-0 bottom-0 left-[34px] w-px bg-line sm:left-[38px]" />
          {items.map((it, i) => {
            const meta = badgeFor(it);
            const num = it.kind === "job" ? null : it.kind === "quote" ? quoteNumber(it.number ?? 0) : invoiceNumber(it.number);
            return (
              <li key={it.key} className="animate-enter relative" style={stagger(Math.min(i, 10))}>
                <Link
                  href={`${d.base}/${KIND_PATH[it.kind]}/${it.id}`}
                  className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60 sm:px-5"
                >
                  <span
                    className={cn(
                      "relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-xl ring-4 ring-surface",
                      it.status === "paid" || it.status === "accepted" || it.status === "done"
                        ? "bg-brand-100 text-brand-700"
                        : it.status === "overdue"
                          ? "bg-brick-100 text-brick-700"
                          : "bg-muted text-ink-soft",
                    )}
                  >
                    <Icon name={KIND_ICON[it.kind]} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{it.title}</span>
                    <span className="block truncate text-xs text-ink-faint">
                      {num ? `${num} · ` : ""}
                      {shortDate(it.at, d.timeZone)}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    {it.amountMinor !== null ? (
                      <span className={cn("text-sm font-semibold tabular-nums", it.kind === "credit" && "text-ink-soft")}>
                        {it.kind === "credit" ? "−" : ""}
                        {formatMoney(it.amountMinor, d.currency)}
                      </span>
                    ) : null}
                    {meta ? <Badge tone={meta.tone}>{meta.label}</Badge> : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="border-t border-line/70 px-5 py-6 text-sm text-ink-soft">
          <T>Quotes, invoices and jobs for this customer show up here.</T>
        </p>
      )}
    </Card>
  );
}

/**
 * One customer: what they brought in, what's still open, the one thing worth
 * chasing (with the reminder written), and everything you did together.
 */
export function CustomerProfileView({ d, children, side }: { d: CustomerProfileData; children?: ReactNode; side?: ReactNode }) {
  const p = d.profile;
  const cur = d.currency;
  const notOverdue = Math.max(0, p.owedMinor - p.overdueMinor);
  const segments: Segment[] = [
    { key: "paid", label: "Paid", value: p.paidMinor, shown: formatMoney(p.paidMinor, cur, { compact: true }), bar: "bg-brand-400", href: "#history" },
    { key: "owed", label: "Waiting", value: notOverdue, shown: formatMoney(notOverdue, cur, { compact: true }), bar: "bg-saffron-400", href: "#history" },
    { key: "late", label: "Overdue", value: p.overdueMinor, shown: formatMoney(p.overdueMinor, cur, { compact: true }), bar: "bg-brick-400", href: "#chase" },
    { key: "quotes", label: "Quotes out", value: p.openQuotesMinor, shown: formatMoney(p.openQuotesMinor, cur, { compact: true }), bar: "bg-sky-400", href: "#history" },
  ].filter((s) => s.value > 0);

  const contactBits = [d.email, d.phone].filter(Boolean).join(" · ");
  const greeting = `Hi ${d.name.trim().split(/\s+/)[0] || d.name}, `;

  return (
    <>
      <Link href={d.demo ? "/demo/customers" : `${d.base}/customers`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> <T>Customers</T>
      </Link>

      <div className="animate-enter mb-4 flex flex-wrap items-center gap-4" style={stagger(0)}>
        <Avatar name={d.name} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-[26px] leading-tight break-words sm:text-3xl">{d.name}</h1>
          <p className="mt-0.5 truncate text-sm text-ink-soft">
            <T vars={{ date: shortDate(d.since, d.timeZone) }}>{"Customer since {date}"}</T>
            {contactBits ? <> · {contactBits}</> : null}
          </p>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {d.phone ? <QuickAction href={`tel:${d.phone}`} icon="phone" label="Call" /> : null}
        {d.phone ? <QuickAction href={whatsappUrl(d.phone, greeting)} icon="message" label="WhatsApp" external /> : null}
        {d.email ? <QuickAction href={`mailto:${d.email}`} icon="mail" label="Email" /> : null}
        {d.newQuoteHref ? (
          <Link href={d.newQuoteHref} className={buttonClasses("primary", "md", "min-h-10")}>
            <Icon name="plus" className="h-4 w-4" /> <T>Quote</T>
          </Link>
        ) : null}
        {d.newInvoiceHref ? (
          <Link href={d.newInvoiceHref} className={buttonClasses("secondary", "md", "min-h-10")}>
            <Icon name="plus" className="h-4 w-4" /> <T>Invoice</T>
          </Link>
        ) : null}
        {d.newJobHref ? (
          <Link href={d.newJobHref} className={buttonClasses("secondary", "md", "min-h-10")}>
            <Icon name="plus" className="h-4 w-4" /> <T>Job</T>
          </Link>
        ) : null}
      </div>

      <MoneySummary
        label="Paid you"
        totalMinor={p.paidMinor}
        currency={cur}
        note={
          p.averageInvoiceMinor !== null ? (
            <T vars={{ n: p.invoiceCount, avg: formatMoney(p.averageInvoiceMinor, cur, { compact: true }) }}>
              {p.invoiceCount === 1 ? "{n} paid invoice · {avg} on average" : "{n} paid invoices · {avg} on average"}
            </T>
          ) : (
            "Nothing paid yet"
          )
        }
        barLabel={segments.length ? "Where their money stands" : "Paid invoices show up here"}
        segments={segments}
        side={[
          {
            icon: "clock",
            label: "Owes you",
            value: formatMoney(p.owedMinor, cur, { compact: true }),
            note: p.overdueCount ? <T vars={{ n: p.overdueCount }}>{p.overdueCount === 1 ? "{n} overdue" : "{n} overdue"}</T> : p.owedMinor ? "Not due yet" : "All settled",
            tone: p.overdueMinor > 0 ? "warn" : undefined,
          },
          {
            icon: "trendingUp",
            label: "Quotes won",
            value: formatMoney(p.wonMinor, cur, { compact: true }),
            note:
              p.winRate !== null ? (
                <T vars={{ pct: Math.round(p.winRate * 100) }}>{"{pct}% said yes"}</T>
              ) : p.openQuotes ? (
                <T vars={{ n: p.openQuotes }}>{p.openQuotes === 1 ? "{n} waiting" : "{n} waiting"}</T>
              ) : (
                "No answers yet"
              ),
          },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="order-2 space-y-4 lg:order-1">
          <History d={d} />
          {children}
        </div>
        <div className="order-1 space-y-4 lg:order-2">
          {d.chase && p.chase ? (
            <section id="chase" className="animate-enter-scale relative overflow-hidden rounded-3xl hero-panel bg-chrome p-5 text-white shadow-glow">
              <div aria-hidden className={cn("absolute -top-16 -right-12 h-44 w-44 rounded-full blur-3xl", p.chase.kind === "invoice" && p.chase.overdueSince ? "bg-red-500/25" : "bg-amber-400/20")} />
              <div className="relative">
                <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-chrome-soft uppercase">
                  <Icon name="zap" className="h-3.5 w-3.5 text-amber-300" /> <T>Chase it</T>
                </p>
                <p className="mt-2 font-display text-3xl tracking-tight tabular-nums">{formatMoney(p.chase.amountMinor, cur)}</p>
                <p className="mt-1 mb-4 text-sm text-chrome-soft">
                  {p.chase.kind === "invoice" ? (
                    p.chase.overdueSince ? (
                      <T vars={{ label: invoiceNumber(p.chase.number), date: shortDate(`${p.chase.overdueSince}T12:00:00Z`, "UTC") }}>{"{label} was due {date}"}</T>
                    ) : null
                  ) : (
                    <T vars={{ label: quoteNumber(p.chase.number) }}>{"{label} has no answer yet"}</T>
                  )}
                  {" · "}
                  {p.chase.title}
                </p>
                <ChasePanel c={d.chase} demo={d.demo} />
              </div>
            </section>
          ) : p.overdueMinor === 0 && p.invoiceCount > 0 ? (
            <section className="animate-enter rounded-3xl border border-line bg-surface p-5 shadow-card">
              <p className="flex items-center gap-2 font-semibold">
                <Icon name="check" className="h-4 w-4 text-brand-600" /> <T>{p.owedMinor ? "Nothing to chase" : "All settled"}</T>
              </p>
              <p className="mt-1 text-sm text-ink-soft">
                <T>{p.owedMinor ? "Nothing is overdue. Meridian shows a ready reminder here when something is." : "Nothing open with this customer. A good moment to offer the next job."}</T>
              </p>
            </section>
          ) : null}
          {side}
        </div>
      </div>
    </>
  );
}
