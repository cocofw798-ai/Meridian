import type { Metadata } from "next";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/action-form";
import { updatePassword } from "@/modules/auth/actions";

export const metadata: Metadata = { title: "Choose a new password" };

// Reached from the password-recovery email link, which signs the user in
// (proxy.ts sends anyone without a session to /login).
export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Choose a new password</h1>
      <p className="mt-1 mb-5 text-sm text-ink-soft">Use at least 10 characters.</p>
      <ActionForm action={updatePassword}>
        <TextField name="password" label="New password" type="password" autoComplete="new-password" required />
        <TextField
          name="confirmPassword"
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          required
        />
        <SubmitButton className="w-full">Update password</SubmitButton>
      </ActionForm>
    </>
  );
}
