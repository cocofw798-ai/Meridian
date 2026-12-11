import Link from "next/link";
import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { getPlan, isPaid, planPrice, type Plan } from "@/lib/plans";
import { openBillingPortal, startCheckout } from "@/modules/billing/actions";
import { sendFeedback } from "@/modules/feedback/actions";
import type { PlanInfo } from "@/modules/billing/queries";
import { PlanCards } from "./plan-cards";
import { UsageMeter } from "./upgrade-note";

function day(iso: string, timeZone: string) {
  return new Date(iso).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric", timeZone });
}

function statusLine(info: PlanInfo, timeZone: string): string | null {
  if (!isPaid(info.plan) || !info.periodEnd) return null;
  if (info.status === "past_due") return "Your last payment didn't go through. Update your card to keep your plan.";
  if (info.cancelAtPeriodEnd) return `Ends on ${day(info.periodEnd, timeZone)}. You can switch it back on any time before then.`;
  if (info.status === "trialing") return `Trial until ${day(info.periodEnd, timeZone)}.`;
  return `Renews on ${day(info.periodEnd, timeZone)}.`;
}

export function BillingView({
  orgId,
  timeZone,
  info,
  isOwner,
  payments,
  notice,
}: {
  orgId: string;
  timeZone: string;
  info: PlanInfo;
  isOwner: boolean;
  payments: boolean;
  notice?: "paid" | "pending" | null;
}) {
  const early = info.earlyAccess;
  /** What the business pays for: early access is Team in use, but nothing billed. */
  const billed = early ? "free" : info.plan;
  const current = getPlan(info.plan);
  const line = early ? null : statusLine(info, timeZone);
  const canAct = isOwner && payments && info.ready && info.launched;

  function action(plan: Plan) {
    if (early && !info.launched) {
      return plan.id === "free" ? (
        <p className="flex min-h-11 items-center text-sm text-ink-soft"><T>No card needed.</T></p>
      ) : (
        <Button variant="secondary" disabled className="w-full">
          <T>Included in early access</T>
        </Button>
      );
    }
    if (plan.id === billed) {
      return (
        <Button variant="secondary" disabled className="w-full">
          <T>Your plan</T>
        </Button>
      );
    }
    if (plan.id === "free") {
      return (
        <p className="flex min-h-11 items-center text-sm text-ink-soft">
          {isPaid(billed) ? "Cancel any time under Manage billing." : "No card needed."}
        </p>
      );
    }
    if (!canAct) {
      return (
        <Button variant={plan.id === "pro" ? "primary" : "secondary"} disabled className="w-full">
          {!isOwner ? "Ask the owner to upgrade" : "Upgrades open soon"}
        </Button>
      );
    }
    const upgrading = billed === "free" || (billed === "pro" && plan.id === "team");
    return (
      <ActionForm action={startCheckout} className="space-y-2">
        <input type="hidden" name="organizationId" value={orgId} />
        <input type="hidden" name="plan" value={plan.id} />
        <SubmitButton variant={plan.id === "pro" ? "signal" : "secondary"} pendingLabel="Opening…" className="w-full">
          {billed === "free" ? `Upgrade to ${plan.name}` : upgrading ? `Move up to ${plan.name}` : `Switch to ${plan.name}`}
          <Icon name="arrowRight" className="h-4 w-4" />
        </SubmitButton>
      </ActionForm>
    );
  }

  return (
    <>
      <PageHeader title="Plan" description="What your business pays, and what's included." />

      <div className="space-y-6">
        {notice === "paid" ? (
          <Alert tone="success">You&rsquo;re on {current.name} now. Everything in it is switched on. Thank you!</Alert>
        ) : notice === "pending" ? (
          <Alert tone="info"><T>We&rsquo;re waiting for Stripe to confirm your payment. This page will show your new plan in a minute.</T></Alert>
        ) : null}
        {!info.ready ? (
          <Alert tone="info"><T>Plans are being set up. Until then, everything is open to you.</T></Alert>
        ) : early && info.earlyAccessUntil ? (
          <Alert tone="info">
            Thanks for joining early. Everything stays switched on, free, until {day(info.earlyAccessUntil, timeZone)}. After that, pick a plan
            or stay on Free: nothing gets deleted.
          </Alert>
        ) : early ? (
          <Alert tone="success">
            <T>Meridian is in early access, so every feature is switched on for your business, free. When paid plans start, you keep everything
            for 30 more days, and this page will show the date.</T>
          </Alert>
        ) : null}

        <Card>
          <CardHeader
            title={
              <span className="flex flex-wrap items-center gap-2">
                {early ? "You\u2019re on early access" : <>You&rsquo;re on {current.name}</>}
                {isPaid(info.plan) && !early ? <span className="text-sm font-normal text-ink-soft">{planPrice(current)} a month</span> : null}
              </span>
            }
            description={
              early
                ? "Everything in Team, free. Your quotes and invoices keep a small \u201cSent with Meridian\u201d line."
                : (line ?? (info.plan === "free" ? "Free for as long as you like." : undefined))
            }
            action={
              isOwner && payments && info.hasCustomer ? (
                <ActionForm action={openBillingPortal} className="space-y-2">
                  <input type="hidden" name="organizationId" value={orgId} />
                  <SubmitButton variant="secondary" size="sm" pendingLabel="Opening…">
                    <Icon name="card" className="h-4 w-4" /> <T>Manage billing</T>
                  </SubmitButton>
                </ActionForm>
              ) : null
            }
          />
          {info.ready ? (
            <CardBody className="grid gap-4 sm:grid-cols-3">
              <UsageMeter label="Quotes this month" used={info.quotesThisMonth} limit={info.documentLimit} />
              <UsageMeter label="Invoices this month" used={info.invoicesThisMonth} limit={info.documentLimit} />
              <UsageMeter label="People" used={info.seatsUsed} limit={info.memberLimit} />
            </CardBody>
          ) : null}
        </Card>

        <PlanCards current={info.ready && !early ? info.plan : undefined} action={action} />

        {early ? <ProInterest orgId={orgId} /> : null}

        <p className="text-sm leading-relaxed text-ink-soft">
          Paid plans are billed monthly through Stripe, per business. Cancel any time: you keep your plan until the end of the month you paid for,
          then move to Free with all your data. See the <Link href="/terms#plans-and-payment" className="font-medium text-ink underline underline-offset-2"><T>Terms</T></Link>.
        </p>
      </div>
    </>
  );
}

/** Asks early-access businesses whether Pro is worth €15 to them; answers reach the founder page. */
function ProInterest({ orgId }: { orgId: string }) {
  const answer = (message: string, label: string, variant: "primary" | "secondary") => (
    <ActionForm action={sendFeedback} className="space-y-2">
      <input type="hidden" name="message" value={message} />
      <input type="hidden" name="page" value={`/o/${orgId}/billing`} />
      <input type="hidden" name="organizationId" value={orgId} />
      <SubmitButton variant={variant} className="w-full" pendingLabel="Sending…">{label}</SubmitButton>
    </ActionForm>
  );
  return (
    <Card>
      <CardHeader
        title="Would Pro be worth €15 a month to you?"
        description="Paid plans aren't open yet. Your answer helps decide what Pro includes and when it starts."
      />
      <CardBody className="grid gap-2 sm:grid-cols-2">
        {answer("Pro interest: yes, I'd pay €15 a month for Pro.", "Yes, tell me when it opens", "primary")}
        {answer("Pro interest: not yet, Free is enough for now.", "Not yet, Free is enough", "secondary")}
      </CardBody>
    </Card>
  );
}
