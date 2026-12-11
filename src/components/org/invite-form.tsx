"use client";

import { T } from "@/components/i18n/lang-provider";
import { ActionForm, SelectField, SubmitButton, TextField } from "@/components/ui/action-form";
import { CopyField } from "@/components/ui/copy-field";
import type { OrgRole } from "@/lib/types";
import { ROLE_LABELS } from "@/lib/permissions";
import { createInvitation } from "@/modules/invitations/actions";

/**
 * Client component so the "show the link after success" callback stays on
 * the client: functions cannot be passed from Server to Client Components.
 */
export function InviteForm({ organizationId, roles }: { organizationId: string; roles: OrgRole[] }) {
  return (
    <ActionForm
      action={createInvitation}
      successSlot={(state) => (state.data?.link ? <CopyField label="Invitation link" value={state.data.link} /> : null)}
    >
      <input type="hidden" name="organizationId" value={organizationId} />
      <TextField name="email" label="Email" type="email" inputMode="email" autoComplete="off" required />
      <SelectField
        name="role"
        label="Role"
        defaultValue="member"
        options={roles.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
        hint="Members can add and edit customers. Viewers can only look."
      />
      <SubmitButton pendingLabel="Creating…"><T>Create invitation link</T></SubmitButton>
    </ActionForm>
  );
}
