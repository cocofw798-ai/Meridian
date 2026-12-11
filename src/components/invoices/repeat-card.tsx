import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { PlanBadge, UpgradeNote } from "@/components/billing/upgrade-note";
import { ActionForm, SelectField, SubmitButton, TextField } from "@/components/ui/action-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Confirm } from "@/components/ui/confirm";
import type { PlanId } from "@/lib/plans";
import { saveInvoiceSchedule, stopInvoiceSchedule } from "@/modules/invoices/actions";
import type { InvoiceSchedule } from "@/modules/invoices/queries";

const EVERY = [
  { value: "1", label: "Every month" },
  { value: "3", label: "Every 3 months" },
  { value: "6", label: "Every 6 months" },
  { value: "12", label: "Every year" },
];

function everyText(months: number) {
  return months === 1 ? "every month" : months === 12 ? "every year" : `every ${months} months`;
}

function longDay(ymd: string) {
  return new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** A month from today in the business's time zone, as YYYY-MM-DD. */
function nextMonth(timeZone: string) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone });
  const [y, m, d] = today.split("-").map(Number);
  const target = new Date(Date.UTC(y, m, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

function ScheduleForm({ orgId, invoiceId, schedule, timeZone }: { orgId: string; invoiceId: string; schedule: InvoiceSchedule | null; timeZone: string }) {
  return (
    <ActionForm action={saveInvoiceSchedule}>
      <input type="hidden" name="organizationId" value={orgId} />
      <input type="hidden" name="invoiceId" value={invoiceId} />
      <SelectField name="everyMonths" label="How often" defaultValue={String(schedule?.everyMonths ?? 1)} options={EVERY} />
      <TextField name="startDate" label="First copy on" type="date" defaultValue={schedule?.nextDate ?? nextMonth(timeZone)} required />
      <SubmitButton variant={schedule ? "secondary" : "primary"} className="w-full">
        {schedule ? "Save changes" : "Repeat this invoice"}
      </SubmitButton>
    </ActionForm>
  );
}

/** Pro: copy an invoice as a new draft every few months, for regular customers. */
export function RepeatCard({
  orgId,
  invoiceId,
  plan,
  schedule,
  timeZone,
}: {
  orgId: string;
  invoiceId: string;
  plan: PlanId;
  schedule: InvoiceSchedule | null;
  timeZone: string;
}) {
  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            Repeat <PlanBadge plan="pro" />
          </span>
        }
        description="For regular work: a copy waits as a draft on the day, ready to check and send."
      />
      <CardBody className="space-y-3">
        {plan === "free" ? (
          <UpgradeNote orgId={orgId} plan="pro" title="Repeat invoices">
            <T>Monthly cleaning, quarterly service, a yearly check: set it once.</T>
          </UpgradeNote>
        ) : schedule ? (
          <>
            <p className="text-sm">
              Repeats <strong>{everyText(schedule.everyMonths)}</strong>. Next copy on <strong>{longDay(schedule.nextDate)}</strong>.
            </p>
            {schedule.lastInvoiceId ? (
              <Link href={`/o/${orgId}/invoices/${schedule.lastInvoiceId}`} className="inline-flex min-h-11 items-center text-sm font-medium text-brand-700 hover:underline">
                <T>Open the latest copy</T>
              </Link>
            ) : null}
            <Confirm label="Change">
              <ScheduleForm orgId={orgId} invoiceId={invoiceId} schedule={schedule} timeZone={timeZone} />
            </Confirm>
            <ActionForm action={stopInvoiceSchedule}>
              <input type="hidden" name="organizationId" value={orgId} />
              <input type="hidden" name="invoiceId" value={invoiceId} />
              <SubmitButton variant="ghost" size="sm" pendingLabel="Stopping…">
                <T>Stop repeating</T>
              </SubmitButton>
            </ActionForm>
          </>
        ) : (
          <ScheduleForm orgId={orgId} invoiceId={invoiceId} schedule={null} timeZone={timeZone} />
        )}
      </CardBody>
    </Card>
  );
}
