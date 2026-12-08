import { TextField } from "@/components/ui/action-form";

export function ContactFields({ defaults }: { defaults?: { name?: string; email?: string | null; phone?: string | null } }) {
  return (
    <>
      <TextField name="name" label="Name" defaultValue={defaults?.name} required maxLength={200} autoComplete="off" />
      <TextField
        name="email"
        label="Email (optional)"
        type="email"
        inputMode="email"
        defaultValue={defaults?.email}
        maxLength={254}
        autoComplete="off"
      />
      <TextField
        name="phone"
        label="Phone (optional)"
        type="tel"
        inputMode="tel"
        defaultValue={defaults?.phone}
        maxLength={40}
        autoComplete="off"
      />
    </>
  );
}
