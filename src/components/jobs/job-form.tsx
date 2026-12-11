import { ActionForm, InlineFormMessage, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/ui/action-form";
import type { ActionState } from "@/lib/action-state";

const DURATIONS = [0, 30, 60, 90, 120, 180, 240, 360, 480, 1440, 2880];

function durationLabel(m: number) {
  if (m === 0) return "Not set";
  if (m < 60) return `${m} minutes`;
  if (m < 1440) return m === 60 ? "1 hour" : `${m / 60} hours`;
  return m === 1440 ? "1 day" : `${m / 1440} days`;
}

/** Fields of a job, for planning a new one or changing one. */
export function JobForm({
  action,
  orgId,
  timeZone,
  contacts,
  members,
  job,
  submitLabel,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  orgId: string;
  timeZone: string;
  contacts: Array<{ id: string; name: string }>;
  members: Array<{ userId: string; name: string }>;
  job?: {
    id?: string;
    title?: string;
    contactId?: string | null;
    quoteId?: string | null;
    address?: string | null;
    notes?: string | null;
    startsLocal?: string | null;
    durationMinutes?: number;
    assignedTo?: string | null;
  };
  submitLabel: string;
}) {
  const duration = job?.durationMinutes ?? 0;
  const durations = DURATIONS.includes(duration) ? DURATIONS : [...DURATIONS, duration].sort((a, b) => a - b);
  return (
    <ActionForm action={action} className="space-y-4">
      <input type="hidden" name="organizationId" value={orgId} />
      <input type="hidden" name="timeZone" value={timeZone} />
      {job?.id ? <input type="hidden" name="jobId" value={job.id} /> : null}
      {job?.quoteId ? <input type="hidden" name="quoteId" value={job.quoteId} /> : null}
      <TextField name="title" label="What's the job?" defaultValue={job?.title} maxLength={200} required placeholder="New bathroom tiles" />
      <SelectField
        name="contactId"
        label="Customer"
        defaultValue={job?.contactId ?? ""}
        options={[{ value: "", label: "No customer" }, ...contacts.map((c) => ({ value: c.id, label: c.name }))]}
      />
      <TextField name="address" label="Address (optional)" defaultValue={job?.address} maxLength={300} autoComplete="street-address" />
      <div className="grid grid-cols-2 gap-3">
        <TextField name="startsAt" label="When (optional)" type="datetime-local" step={900} defaultValue={job?.startsLocal ?? ""} />
        <SelectField name="duration" label="Takes" defaultValue={String(duration)} options={durations.map((m) => ({ value: String(m), label: durationLabel(m) }))} />
      </div>
      {members.length > 1 ? (
        <SelectField
          name="assignedTo"
          label="Who does it"
          defaultValue={job?.assignedTo ?? ""}
          options={[{ value: "", label: "Anyone" }, ...members.map((m) => ({ value: m.userId, label: m.name }))]}
        />
      ) : null}
      <TextAreaField name="notes" label="Notes (optional)" defaultValue={job?.notes} maxLength={5000} rows={4} placeholder="Key under the mat. Measure the window first." />
      <SubmitButton pendingLabel="Saving…">{submitLabel}</SubmitButton>
      <InlineFormMessage />
    </ActionForm>
  );
}
