import { T } from "@/components/i18n/lang-provider";
import type { Metadata } from "next";
import Link from "next/link";
import { Elapsed } from "@/components/jobs/elapsed";
import { JobForm } from "@/components/jobs/job-form";
import { Icon } from "@/components/icons";
import { PhotosCard } from "@/components/photos/photos-card";
import { ActionForm, InlineFormMessage, SubmitButton, TextField } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Confirm } from "@/components/ui/confirm";
import { getCurrentUser } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { can } from "@/lib/permissions";
import { utcToZoned } from "@/lib/zoned-time";
import { listCatalog } from "@/modules/catalog/queries";
import { listContacts } from "@/modules/contacts/queries";
import {
  addChecklistItem,
  addTime,
  billHours,
  deleteChecklistItem,
  deleteJob,
  deleteTime,
  setJobStatus,
  startTimer,
  stopTimer,
  toggleChecklistItem,
  updateJob,
} from "@/modules/jobs/actions";
import { todayIn } from "@/modules/invoices/status";
import { getJob, getRunningTimer, minutesOf } from "@/modules/jobs/queries";
import { hoursLabel, JOB_STATUS_META } from "@/modules/jobs/status";
import { listMembers } from "@/modules/members/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { listDocumentPhotos } from "@/modules/photos/queries";

export const metadata: Metadata = { title: "Job" };

const HOURLY = /hour|uur|stunde|heure|hora|labou?r|arbeid|arbeit/i;

function Hidden({ values }: { values: Record<string, string> }) {
  return (
    <>
      {Object.entries(values).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
    </>
  );
}

export default async function JobPage({ params }: PageProps<"/o/[orgId]/jobs/[jobId]">) {
  const { orgId, jobId } = await params;
  const { organization, role } = await getOrganizationContext(orgId);
  const user = await getCurrentUser();
  const canWrite = can.writeQuotes(role);
  const tz = organization.timezone;
  const cur = organization.currencyCode;
  const [job, photos, members, contacts, catalog, running] = await Promise.all([
    getJob(orgId, jobId),
    listDocumentPhotos(orgId, { jobId }),
    listMembers(orgId),
    canWrite ? listContacts(orgId) : [],
    canWrite ? listCatalog(orgId) : [],
    user ? getRunningTimer(orgId, user.id) : null,
  ]);
  const meta = JOB_STATUS_META[job.status];
  const ids = { organizationId: orgId, jobId: job.id };
  const nameOf = (id: string | null) => {
    const m = members.find((x) => x.userId === id);
    return m ? (m.displayName ?? m.email) : "Someone";
  };
  const when = new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  const short = new Intl.DateTimeFormat("en-GB", { timeZone: tz, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const { billed, unbilled } = minutesOf(job.time);
  const runningHere = running?.jobId === job.id ? running : null;
  const doneCount = job.checklist.filter((c) => c.done).length;
  const hourly = catalog.find((c) => HOURLY.test(c.name));
  const rates = catalog.map((c) => c.taxRateBp);
  const commonTax = rates.length ? [...rates].sort((a, b) => rates.filter((r) => r === b).length - rates.filter((r) => r === a).length)[0] : 0;
  const today = todayIn(tz);
  const duration = job.startsAt && job.endsAt ? Math.round((new Date(job.endsAt).getTime() - new Date(job.startsAt).getTime()) / 60000) : 0;

  return (
    <div className="max-w-2xl space-y-4">
      <Link href={`/o/${orgId}/jobs`} className="inline-flex min-h-10 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> <T>Jobs</T>
      </Link>

      <section className="rounded-3xl bg-surface p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={meta.tone} dot>{meta.label}</Badge>
          {job.assignedTo ? <span className="text-sm text-ink-soft">· {nameOf(job.assignedTo)}</span> : null}
        </div>
        <h1 className="mt-2 text-[26px] leading-tight break-words sm:text-3xl">{job.title}</h1>
        <ul className="mt-3 space-y-1.5 text-sm text-ink-soft">
          {job.customerName && job.contactId ? (
            <li className="flex items-center gap-2"><Icon name="customers" className="h-4 w-4" /><Link href={`/o/${orgId}/customers/${job.contactId}`} className="text-ink underline-offset-2 hover:underline">{job.customerName}</Link></li>
          ) : null}
          <li className="flex items-center gap-2"><Icon name="calendar" className="h-4 w-4" />{job.startsAt ? when.format(new Date(job.startsAt)) : "Not scheduled yet"}{duration ? ` · ${hoursLabel(duration)}` : ""}</li>
          {job.address ? (
            <li className="flex items-center gap-2">
              <Icon name="mapPin" className="h-4 w-4" />
              <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(job.address)}`} target="_blank" rel="noopener noreferrer" className="text-ink underline-offset-2 hover:underline">{job.address}</a>
            </li>
          ) : null}
          {job.quoteId ? (
            <li className="flex items-center gap-2"><Icon name="quote" className="h-4 w-4" /><Link href={`/o/${orgId}/quotes/${job.quoteId}`} className="text-ink underline-offset-2 hover:underline"><T>From a quote</T></Link></li>
          ) : null}
          {job.invoiceId ? (
            <li className="flex items-center gap-2"><Icon name="receipt" className="h-4 w-4" /><Link href={`/o/${orgId}/invoices/${job.invoiceId}`} className="text-ink underline-offset-2 hover:underline">Invoice{job.invoiceStatus ? ` (${job.invoiceStatus})` : ""}</Link></li>
          ) : null}
        </ul>
        {job.notes ? <p className="mt-4 rounded-2xl bg-muted p-3 text-sm whitespace-pre-wrap break-words">{job.notes}</p> : null}
        {canWrite ? (
          <div className="mt-5 flex flex-wrap gap-2">
            {meta.next ? (
              <ActionForm action={setJobStatus} hideSuccess>
                <Hidden values={{ ...ids, status: meta.next.status }} />
                <SubmitButton pendingLabel="Saving…"><Icon name={meta.next.status === "done" ? "check" : "arrowRight"} className="h-4 w-4" /> {meta.next.label}</SubmitButton>
                <InlineFormMessage />
              </ActionForm>
            ) : null}
            {job.status === "done" || job.status === "cancelled" || job.status === "invoiced" ? (
              <ActionForm action={setJobStatus} hideSuccess>
                <Hidden values={{ ...ids, status: job.status === "cancelled" ? "planned" : "busy" }} />
                <SubmitButton variant="secondary" pendingLabel="Saving…">{job.status === "cancelled" ? "Plan it again" : "Reopen"}</SubmitButton>
              </ActionForm>
            ) : (
              <ActionForm action={setJobStatus} hideSuccess>
                <Hidden values={{ ...ids, status: "cancelled" }} />
                <SubmitButton variant="ghost" pendingLabel="Saving…"><T>Cancel job</T></SubmitButton>
              </ActionForm>
            )}
          </div>
        ) : null}
      </section>

      <Card>
        <CardHeader title="Time" description={`${hoursLabel(unbilled)} not billed${billed ? ` · ${hoursLabel(billed)} billed` : ""}`} />
        <CardBody className="space-y-4">
          {canWrite ? (
            runningHere ? (
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-chrome p-4 text-white">
                <span>
                  <span className="block text-xs tracking-wide text-white/70 uppercase"><T>Timer running</T></span>
                  <span className="text-2xl font-semibold"><Elapsed startedAt={runningHere.startedAt} /></span>
                </span>
                <ActionForm action={stopTimer} hideSuccess>
                  <Hidden values={{ organizationId: orgId, entryId: runningHere.id }} />
                  <SubmitButton variant="secondary" pendingLabel="Stopping…"><Icon name="x" className="h-4 w-4" /> <T>Stop</T></SubmitButton>
                  <InlineFormMessage />
                </ActionForm>
              </div>
            ) : running ? (
              <p className="rounded-2xl bg-muted p-3 text-sm">
                Your timer is running on <Link href={`/o/${orgId}/jobs/${running.jobId}`} className="font-medium underline underline-offset-2">{running.jobTitle}</Link>. Stop it there first.
              </p>
            ) : job.status !== "invoiced" && job.status !== "cancelled" ? (
              <ActionForm action={startTimer} hideSuccess>
                <Hidden values={ids} />
                <SubmitButton pendingLabel="Starting…"><Icon name="clock" className="h-4 w-4" /> <T>Start timer</T></SubmitButton>
                <InlineFormMessage />
              </ActionForm>
            ) : null
          ) : null}

          {job.time.length ? (
            <ul className="divide-y divide-line rounded-2xl border border-line">
              {job.time.map((t) => {
                const minutes = t.endedAt ? Math.round((new Date(t.endedAt).getTime() - new Date(t.startedAt).getTime()) / 60000) : null;
                return (
                  <li key={t.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{minutes === null ? "Running" : hoursLabel(minutes)}</span>
                      <span className="text-ink-soft"> · {nameOf(t.userId)} · {short.format(new Date(t.startedAt))}</span>
                      {t.note ? <span className="block truncate text-ink-soft">{t.note}</span> : null}
                    </span>
                    {t.invoiceId ? <Badge tone="brand"><T>Billed</T></Badge> : null}
                    {canWrite && !t.invoiceId && t.endedAt ? (
                      <ActionForm action={deleteTime} hideSuccess>
                        <Hidden values={{ organizationId: orgId, entryId: t.id }} />
                        <SubmitButton variant="ghost" size="sm" className="text-red-700" pendingLabel="…"><Icon name="trash" className="h-4 w-4" /><span className="sr-only"><T>Remove</T></span></SubmitButton>
                      </ActionForm>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : null}

          {canWrite && job.status !== "cancelled" ? (
            <details className="rounded-2xl border border-line p-3">
              <summary className="cursor-pointer text-sm font-medium"><T>Add time by hand</T></summary>
              <ActionForm action={addTime} hideSuccess={false} className="mt-3 space-y-3">
                <Hidden values={{ ...ids, timeZone: tz }} />
                <div className="grid grid-cols-2 gap-3">
                  <TextField name="date" label="Day" type="date" defaultValue={today} required />
                  <TextField name="hours" label="Hours" inputMode="decimal" placeholder="1.5" required />
                </div>
                <TextField name="note" label="What was done (optional)" maxLength={200} />
                <SubmitButton size="sm" pendingLabel="Adding…"><T>Add time</T></SubmitButton>
                <InlineFormMessage />
              </ActionForm>
            </details>
          ) : null}

          {canWrite && unbilled > 0 ? (
            <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4">
              <p className="font-medium">Put {hoursLabel(unbilled)} on an invoice</p>
              <p className="mt-0.5 text-sm text-ink-soft">
                {job.invoiceId && job.invoiceStatus === "draft" ? "Adds a line to this job's draft invoice." : job.contactId ? "Makes a draft invoice for the customer, ready to check and send." : "Add a customer to the job first."}
              </p>
              {job.contactId || (job.invoiceId && job.invoiceStatus === "draft") ? (
                <ActionForm action={billHours} className="mt-3 space-y-3">
                  <Hidden values={{ ...ids, currency: cur }} />
                  <div className="grid grid-cols-2 gap-3">
                    <TextField name="rate" label={`Rate per hour (${cur})`} inputMode="decimal" required defaultValue={hourly ? (hourly.unitPriceMinor / 100).toFixed(2) : ""} />
                    <TextField name="taxRate" label="VAT %" inputMode="decimal" defaultValue={String((hourly?.taxRateBp ?? commonTax) / 100)} />
                  </div>
                  {hourly ? <p className="text-xs text-ink-soft">Rate from your price list: {hourly.name}, {formatMoney(hourly.unitPriceMinor, cur)}.</p> : null}
                  <SubmitButton pendingLabel="Making the invoice…"><Icon name="receipt" className="h-4 w-4" /> <T>Bill the hours</T></SubmitButton>
                  <InlineFormMessage />
                </ActionForm>
              ) : null}
            </div>
          ) : null}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Checklist" description={job.checklist.length ? `${doneCount} of ${job.checklist.length} done` : "Steps for this job, so nothing is forgotten."} />
        <CardBody className="space-y-3">
          {job.checklist.length ? (
            <ul className="space-y-1">
              {job.checklist.map((c) => (
                <li key={c.id} className="flex items-center gap-2">
                  {canWrite ? (
                    <ActionForm action={toggleChecklistItem} hideSuccess className="min-w-0 flex-1">
                      <Hidden values={{ organizationId: orgId, itemId: c.id, done: String(!c.done) }} />
                      <button type="submit" className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left hover:bg-muted">
                        <span className={c.done ? "grid h-6 w-6 shrink-0 place-items-center rounded-md bg-brand-600 text-white" : "h-6 w-6 shrink-0 rounded-md border-2 border-line"}>
                          {c.done ? <Icon name="check" className="h-4 w-4" /> : null}
                        </span>
                        <span className={c.done ? "break-words text-ink-soft line-through" : "break-words"}>{c.body}</span>
                        <span className="sr-only">{c.done ? "(done, tap to undo)" : "(tap when done)"}</span>
                      </button>
                    </ActionForm>
                  ) : (
                    <span className={c.done ? "flex-1 text-ink-soft line-through" : "flex-1"}>{c.body}</span>
                  )}
                  {canWrite ? (
                    <ActionForm action={deleteChecklistItem} hideSuccess>
                      <Hidden values={{ organizationId: orgId, itemId: c.id }} />
                      <SubmitButton variant="ghost" size="sm" pendingLabel="…"><Icon name="x" className="h-4 w-4" /><span className="sr-only"><T>Remove step</T></span></SubmitButton>
                    </ActionForm>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          {canWrite ? (
            <ActionForm action={addChecklistItem} hideSuccess className="flex items-end gap-2">
              <Hidden values={ids} />
              <div className="min-w-0 flex-1"><TextField name="body" label="Add a step" maxLength={200} placeholder="Cover the floor" required /></div>
              <SubmitButton variant="secondary" pendingLabel="…"><Icon name="plus" className="h-4 w-4" /><span className="sr-only"><T>Add</T></span></SubmitButton>
            </ActionForm>
          ) : null}
        </CardBody>
      </Card>

      {photos.ready ? <PhotosCard orgId={orgId} parentField="jobId" parentId={job.id} photos={photos.photos} editable={canWrite} kind="job" /> : null}

      {canWrite ? (
        <Card>
          <CardHeader title="Change the job" />
          <CardBody>
            <JobForm
              action={updateJob}
              orgId={orgId}
              timeZone={tz}
              contacts={contacts.map((c) => ({ id: c.id, name: c.name }))}
              members={members.map((m) => ({ userId: m.userId, name: m.displayName ?? m.email }))}
              job={{
                id: job.id,
                title: job.title,
                contactId: job.contactId,
                quoteId: job.quoteId,
                address: job.address,
                notes: job.notes,
                startsLocal: job.startsAt ? utcToZoned(job.startsAt, tz) : null,
                durationMinutes: duration,
                assignedTo: job.assignedTo,
              }}
              submitLabel="Save job"
            />
            <div className="mt-6 border-t border-line pt-4">
              <Confirm label="Delete job">
                <ActionForm action={deleteJob} className="space-y-2">
                  <Hidden values={ids} />
                  <p className="text-sm text-ink-soft"><T>This removes the job, its checklist, photos and time. Invoices stay.</T></p>
                  <SubmitButton variant="danger" pendingLabel="Deleting…"><T>Delete for good</T></SubmitButton>
                  <InlineFormMessage />
                </ActionForm>
              </Confirm>
            </div>
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}
