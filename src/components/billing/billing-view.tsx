import { Icon } from "@/components/icons";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { getPlan, isPaid, planPrice, type Plan } from "@/lib/plans";
import { openBillingPortal, startCheckout } from "@/modules/billing/actions";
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
  const current = getPlan(info.plan);
  const line = statusLine(info, timeZone);
  const canAct = isOwner && payments && info.ready;

  function action(plan: Plan) {
    if (plan.id === info.plan) {
      return (
        <Button variant="secondary" disabled className="w-full">
          Your plan
        </Button>
      );
    }
    if (plan.id === "free") {
      return (
        <p className="flex min-h-11 items-center text-sm text-ink-soft">
          {isPaid(info.plan) ? "Cancel any time under Manage billing." : "No card needed."}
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
    const upgrading = info.plan === "free" || (info.plan === "pro" && plan.id === "team");
    return (
      <ActionForm action={startCheckout} className="space-y-2">
        <input type="hidden" name="organizationId" value={orgId} />
        <input type="hidden" name="plan" value={plan.id} />
        <SubmitButton variant={plan.id === "pro" ? "signal" : "secondary"} pendingLabel="Opening…" className="w-full">
          {info.plan === "free" ? `Upgrade to ${plan.name}` : upgrading ? `Move up to ${plan.name}` : `Switch to ${plan.name}`}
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
          <Alert tone="info">We&rsquo;re waiting for Stripe to confirm your payment. This page will show your new plan in a minute.</Alert>
        ) : null}
        {!info.ready ? (
          <Alert tone="info">Plans are being set up. Until then, everything is open to you.</Alert>
        ) : info.earlyAccessUntil && info.plan === "free" ? (
          <Alert tone="info">
            Thanks for joining early. Your business has no Free limits until {day(info.earlyAccessUntil, timeZone)}.
          </Alert>
        ) : null}

        <Card>
          <CardHeader
            title={
              <span className="flex flex-wrap items-center gap-2">
                You&rsquo;re on {current.name}
                {isPaid(info.plan) ? <span className="text-sm font-normal text-ink-soft">{planPrice(current)} a month</span> : null}
              </span>
            }
            description={line ?? (info.plan === "free" ? "Free for as long as you like." : undefined)}
            action={
              isOwner && payments && info.hasCustomer ? (
                <ActionForm action={openBillingPortal} className="space-y-2">
                  <input type="hidden" name="organizationId" value={orgId} />
                  <SubmitButton variant="secondary" size="sm" pendingLabel="Opening…">
                    <Icon name="card" className="h-4 w-4" /> Manage billing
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

        <PlanCards current={info.ready ? info.plan : undefined} action={action} />

        <p className="text-sm leading-relaxed text-ink-soft">
          Paid plans are billed monthly through Stripe, per business. Cancel any time: you keep your plan until the end of the month you paid for,
          then move to Free with all your data. See the <a href="/terms#plans-and-payment" className="font-medium text-ink underline underline-offset-2">Terms</a>.
        </p>
      </div>
    </>
  );
}
