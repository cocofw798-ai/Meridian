import { TextAreaField, TextField } from "@/components/ui/action-form";

type Defaults = { name?: string; email?: string | null; phone?: string | null; company?: string | null; message?: string | null };

export function LeadFields({ defaults }: { defaults?: Defaults }) {
  return (
    <>
      <TextField name="name" label="Name" defaultValue={defaults?.name} required maxLength={200} autoComplete="off" />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="email" label="Email" type="email" inputMode="email" defaultValue={defaults?.email} maxLength={254} autoComplete="off" />
        <TextField name="phone" label="Phone" type="tel" inputMode="tel" defaultValue={defaults?.phone} maxLength={40} autoComplete="off" />
      </div>
      <TextField name="company" label="Company" defaultValue={defaults?.company} maxLength={200} autoComplete="off" />
      <TextAreaField name="message" label="What do they need?" defaultValue={defaults?.message} maxLength={5000} />
    </>
  );
}
