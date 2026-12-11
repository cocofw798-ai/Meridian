"use client";

import { T } from "@/components/i18n/lang-provider";
import { useActionState, useRef } from "react";
import { idleState } from "@/lib/action-state";
import type { OrgRole } from "@/lib/types";
import { ROLE_LABELS } from "@/lib/permissions";
import { changeMemberRole } from "@/modules/members/actions";

/** Role picker that saves as soon as a new role is chosen. */
export function RoleSelect({ membershipId, role, options }: { membershipId: string; role: OrgRole; options: OrgRole[] }) {
  const [state, action, pending] = useActionState(changeMemberRole, idleState);
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <form ref={formRef} action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="membershipId" value={membershipId} />
      <label className="sr-only" htmlFor={`role-${membershipId}`}><T>Role</T></label>
      <select
        id={`role-${membershipId}`}
        name="role"
        defaultValue={role}
        disabled={pending}
        onChange={() => formRef.current?.requestSubmit()}
        className="min-h-10 rounded-lg border border-line bg-surface px-2 text-sm"
      >
        {Array.from(new Set([role, ...options])).map((r) => (
          <option key={r} value={r}>{ROLE_LABELS[r]}</option>
        ))}
      </select>
      {state.status === "error" ? <p className="text-xs text-red-700">{state.message}</p> : null}
    </form>
  );
}
