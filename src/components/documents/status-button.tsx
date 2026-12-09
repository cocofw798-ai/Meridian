import type { ReactNode } from "react";
import { ActionForm, InlineFormMessage, SubmitButton } from "@/components/ui/action-form";
import type { ActionState } from "@/lib/action-state";

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

/** One-tap status change for a quote or invoice. */
export function StatusButton({
  action,
  orgId,
  parentField,
  parentId,
  status,
  variant = "secondary",
  className,
  children,
}: {
  action: Action;
  orgId: string;
  parentField: "quoteId" | "invoiceId";
  parentId: string;
  status: string;
  variant?: "primary" | "secondary" | "accent" | "onDark" | "ghost" | "danger";
  className?: string;
  children: ReactNode;
}) {
  return (
    <ActionForm action={action} hideSuccess className="space-y-2">
      <input type="hidden" name="organizationId" value={orgId} />
      <input type="hidden" name={parentField} value={parentId} />
      <input type="hidden" name="status" value={status} />
      <InlineFormMessage />
      <SubmitButton variant={variant} className={className} pendingLabel="One moment…">
        {children}
      </SubmitButton>
    </ActionForm>
  );
}
