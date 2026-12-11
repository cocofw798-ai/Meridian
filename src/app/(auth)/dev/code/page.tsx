import { ActionForm, SubmitButton, TextField } from "@/components/ui/action-form";
import { verifySignInCode } from "@/modules/auth/two-step-actions";

/** Preview of the sign-in code screen (local development only). */
export default function TwoStepCodePreview() {
  return (
    <>
      <h1 className="text-[30px] leading-[1.04]">One more step</h1>
      <p className="mt-1 mb-5 text-sm text-ink-soft">Open your authenticator app and type the 6-digit code for Meridian.</p>
      <ActionForm action={verifySignInCode} className="mt-4">
        <TextField name="code" label="Code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" required />
        <SubmitButton variant="signal" className="w-full">Continue</SubmitButton>
      </ActionForm>
    </>
  );
}
