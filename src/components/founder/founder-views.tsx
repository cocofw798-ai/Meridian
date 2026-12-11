import Link from "next/link";
import { Icon } from "@/components/icons";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import type { SetupItem } from "@/modules/founder/setup";
import { Confirm } from "@/components/ui/confirm";
import { EmptyState } from "@/components/ui/empty-state";
import { markFeedback, moderatePost } from "@/modules/founder/actions";
import type { FeedbackItem, FounderStats, ReportItem } from "@/modules/founder/queries";

const when = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const weekLabel = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function Stat({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="mt-1 font-display text-[28px] leading-tight tracking-[-0.03em] text-ink tabular-nums">{value.toLocaleString("en")}</p>
      {sub ? <p className="mt-0.5 text-xs text-ink-soft">{sub}</p> : null}
    </div>
  );
}

/** New accounts per week: one series, bars on a zero baseline, hover or tap for the number. */
function WeeklyChart({ weeks }: { weeks: FounderStats["weeks"] }) {
  const max = Math.max(...weeks.map((w) => w.people), 0);
  const last = weeks.length - 1;
  return (
    <figure>
      <div className="relative h-40">
        <div className="absolute inset-x-0 top-5 border-t border-dashed border-line" />
        {max > 0 ? <span className="absolute top-0 right-0 text-[11px] text-ink-faint tabular-nums">{max}</span> : null}
        <ol className="absolute inset-x-0 top-5 bottom-0 flex items-end justify-between gap-[2px] border-b border-line">
          {weeks.map((w, i) => {
            const h = max > 0 ? Math.max((w.people / max) * 100, w.people > 0 ? 3 : 0) : 0;
            return (
              <li key={w.week} className="group relative flex h-full flex-1 items-end justify-center">
                <span
                  tabIndex={0}
                  aria-label={`Week of ${weekLabel(w.week)}: ${w.people} new people, ${w.businesses} new businesses`}
                  className="relative flex h-full w-full max-w-6 items-end justify-center rounded-t-[4px] outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
                >
                  <span className={i === last ? "w-full rounded-t-[4px] bg-brand-600" : "w-full rounded-t-[4px] bg-brand-500 group-hover:bg-brand-600"} style={{ height: `${h}%` }} />
                  <span className="pointer-events-none absolute bottom-full z-10 mb-1.5 hidden rounded-lg bg-ink px-2 py-1 text-[11px] whitespace-nowrap text-surface shadow-soft-lg group-focus-within:block group-hover:block">
                    {weekLabel(w.week)} · {w.people} people · {w.businesses} businesses
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <div aria-hidden className="mt-1.5 flex justify-between text-[10px] text-ink-faint">
        <span>{weeks[0] ? weekLabel(weeks[0].week) : ""}</span>
        <span className="font-semibold text-ink">This week</span>
      </div>
      <details className="mt-3 text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-ink-soft hover:text-ink">Show as table</summary>
        <table className="mt-1 w-full text-left">
          <thead>
            <tr className="text-xs text-ink-soft">
              <th className="py-1.5 font-medium">Week of</th>
              <th className="py-1.5 text-right font-medium">People</th>
              <th className="py-1.5 text-right font-medium">Businesses</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {[...weeks].reverse().map((w) => (
              <tr key={w.week}>
                <td className="py-1.5">{weekLabel(w.week)}</td>
                <td className="py-1.5 text-right tabular-nums">{w.people}</td>
                <td className="py-1.5 text-right tabular-nums">{w.businesses}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

export function FounderDashboard({ stats, feedback, setup = [] }: { stats: FounderStats; feedback: FeedbackItem[]; setup?: SetupItem[] }) {
  return (
    <>
      <header className="animate-enter">
        <p className="font-mono text-xs tracking-[0.2em] text-ink-soft uppercase">Founder</p>
        <h1 className="mt-1 text-[34px] leading-[1.04] sm:text-5xl">How Meridian is doing.</h1>
        <p className="mt-2 text-[15px] text-ink-soft">Counts only. Nobody&apos;s quotes, invoices or customers are shown here.</p>
      </header>

      <section className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="People" value={stats.people} sub={`+${stats.people_7d} this week · +${stats.people_30d} in 30 days`} />
        <Stat label="Businesses" value={stats.businesses} sub={`+${stats.businesses_7d} this week · +${stats.businesses_30d} in 30 days`} />
        <Stat label="Active businesses" value={stats.active_30d} sub="Made a quote or invoice in 30 days" />
        <Stat label="Quotes sent" value={stats.quotes_sent_30d} sub={`${stats.quotes_accepted_30d} accepted · last 30 days`} />
        <Stat label="Invoices sent" value={stats.invoices_sent_30d} sub={`${stats.invoices_paid_30d} paid · last 30 days`} />
        <Stat label="New leads" value={stats.leads_30d} sub={`${stats.posts_30d} community posts · 30 days`} />
      </section>

      <Card className="mt-4">
        <CardHeader title="New people per week" description="Accounts created, last 12 weeks." />
        <CardBody>
          <WeeklyChart weeks={stats.weeks} />
        </CardBody>
      </Card>

      <Link href="/founder/reports" className="lift mt-4 flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-clay-50 text-clay-700"><Icon name="flag" /></span>
        <span className="flex-1">
          <span className="block font-medium">Community reports</span>
          <span className="block text-sm text-ink-soft">{stats.reports_open === 0 ? "Nothing to review" : `${stats.reports_open} post${stats.reports_open === 1 ? "" : "s"} to review`}</span>
        </span>
        <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
      </Link>

      {setup.length > 0 ? (
        <Card className="mt-4">
          <CardHeader
            title="Switched on"
            description={`${setup.filter((s) => s.on).length} of ${setup.length}. Each one is a setting in Vercel: Project, Settings, Environment Variables.`}
          />
          <ul className="divide-y divide-line">
            {setup.map((s) => (
              <li key={s.name} className="flex items-start gap-3 p-4">
                <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${s.on ? "bg-brand-500 text-white" : "bg-muted text-ink-faint"}`}>
                  <Icon name={s.on ? "check" : "x"} className="h-3.5 w-3.5" strokeWidth={2.5} />
                </span>
                <span className="min-w-0">
                  <span className="block font-medium">{s.name} <span className="text-sm font-normal text-ink-soft">· {s.on ? "on" : "off"}</span></span>
                  <span className="block text-sm text-ink-soft">{s.unlocks}</span>
                  {s.on ? null : <span className="mt-1 block font-mono text-xs break-words text-ink-faint">Needs {s.needs}</span>}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card className="mt-4">
        <CardHeader title="Feedback" description={stats.feedback_open === 0 ? "All read." : `${stats.feedback_open} open`} />
        {feedback.length === 0 ? (
          <EmptyState icon="sparkles" title="No feedback yet." description="People send it from Settings or the side menu." />
        ) : (
          <ul className="divide-y divide-line">
            {feedback.map((f) => (
              <li key={f.id} className={f.done ? "p-4 opacity-60" : "p-4"}>
                <p className="text-[15px] whitespace-pre-line">{f.message}</p>
                <p className="mt-2 text-xs text-ink-soft">
                  {f.senderName ?? "Someone"}
                  {f.businessName ? ` · ${f.businessName}` : ""} · {when(f.createdAt)}
                  {f.page ? ` · on ${f.page}` : ""}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <a href={`mailto:${f.senderEmail}?subject=${encodeURIComponent("Your Meridian feedback")}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium hover:bg-muted">
                    <Icon name="mail" className="h-4 w-4" /> Reply
                  </a>
                  <ActionForm action={markFeedback} hideSuccess className="space-y-0">
                    <input type="hidden" name="id" value={f.id} />
                    <input type="hidden" name="done" value={f.done ? "0" : "1"} />
                    <SubmitButton variant="ghost" size="sm">{f.done ? "Reopen" : "Mark done"}</SubmitButton>
                  </ActionForm>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

const REASONS: Record<string, string> = { spam: "Spam", harassment: "Harassment", fake: "Fake", other: "Other" };

function Moderate({ postId, action, label, variant = "secondary" }: { postId: string; action: string; label: string; variant?: "secondary" | "danger" | "ghost" }) {
  return (
    <ActionForm action={moderatePost} hideSuccess className="space-y-0">
      <input type="hidden" name="postId" value={postId} />
      <input type="hidden" name="action" value={action} />
      <SubmitButton variant={variant} size="sm">{label}</SubmitButton>
    </ActionForm>
  );
}

export function ReportsView({ reports }: { reports: ReportItem[] }) {
  return (
    <>
      <Link href="/founder" className="inline-flex min-h-10 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> Dashboard
      </Link>
      <h1 className="mt-2 text-[34px] leading-[1.04]">Community reports</h1>
      <p className="mt-2 text-[15px] text-ink-soft">
        Posts people reported. Three reports hide a post until you decide. Remove it, keep it, or suspend the author (their posts disappear and they can&apos;t post or message).
      </p>
      {reports.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-ink/20">
          <EmptyState icon="check" title="Nothing to review." description="New reports show up here." />
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {reports.map((r) => (
            <li key={r.postId}>
              <Card>
                <CardBody className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={r.reports >= 3 ? "red" : "amber"}>{r.reports} report{r.reports === 1 ? "" : "s"}</Badge>
                    {r.reasons.map((x) => <Badge key={x}>{REASONS[x] ?? x}</Badge>)}
                    {r.hidden ? <Badge tone="neutral" dot>Hidden</Badge> : <Badge tone="green" dot>Visible</Badge>}
                    {r.authorSuspended ? <Badge tone="red">Author suspended</Badge> : null}
                  </div>
                  <blockquote className="rounded-xl bg-muted p-3 text-[15px] whitespace-pre-line">{r.body}</blockquote>
                  <p className="text-xs text-ink-soft">
                    By{" "}
                    <Link href={`/community/u/${r.authorId}`} className="font-medium text-ink underline underline-offset-2">
                      {r.authorName ?? "someone"}
                    </Link>{" "}
                    · posted {when(r.postedAt)} · last report {when(r.lastReportAt)}
                  </p>
                  {r.details.length ? (
                    <ul className="space-y-1 text-sm text-ink-soft">
                      {r.details.map((d, i) => <li key={i}>&ldquo;{d}&rdquo;</li>)}
                    </ul>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Moderate postId={r.postId} action="remove" label="Remove post" variant="danger" />
                    <Moderate postId={r.postId} action="keep" label="Keep post" />
                    {r.authorSuspended ? (
                      <Moderate postId={r.postId} action="unsuspend" label="Lift suspension" variant="ghost" />
                    ) : (
                      <Confirm label="Suspend author">
                        <Moderate postId={r.postId} action="suspend" label="Yes, suspend" variant="danger" />
                      </Confirm>
                    )}
                  </div>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
