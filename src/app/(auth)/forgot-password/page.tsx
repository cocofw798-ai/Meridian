import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/action-form";
import { requestPasswordReset } from "@/modules/auth/actions";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-[30px] leading-[0.95] uppercase">Reset your password</h1>
      <p className="mt-1 mb-5 text-sm text-ink-soft">We&apos;ll email you a link to choose a new password.</p>
      <ActionForm action={requestPasswordReset}>
        <TextField name="email" label="Email" type="email" autoComplete="email" inputMode="email" required />
        <SubmitButton className="w-full" pendingLabel="Sending…">
          Send reset link
        </SubmitButton>
      </ActionForm>
      <Link href="/login" className="mt-5 inline-block text-sm font-semibold text-ink underline decoration-signal decoration-2 underline-offset-2 hover:decoration-ink">
        Back to sign in
      </Link>
    </>
  );
}
