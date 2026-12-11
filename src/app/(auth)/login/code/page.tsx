import type { Metadata } from "next";
import { Suspense } from "react";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/action-form";
import { SignOutButton } from "@/components/sign-out-button";
import { verifySignInCode } from "@/modules/auth/two-step-actions";

export const metadata: Metadata = { title: "Your code" };

async function NextField({ searchParams }: { searchParams: PageProps<"/login/code">["searchParams"] }) {
  const { next } = await searchParams;
  return <input type="hidden" name="next" value={typeof next === "string" ? next : ""} />;
}

export default function TwoStepCodePage({ searchParams }: PageProps<"/login/code">) {
  return (
    <>
      <h1 className="text-[30px] leading-[1.04]">One more step</h1>
      <p className="mt-1 mb-5 text-sm text-ink-soft">Open your authenticator app and type the 6-digit code for Meridian.</p>
      <ActionForm action={verifySignInCode} className="mt-4">
        <Suspense>
          <NextField searchParams={searchParams} />
        </Suspense>
        <TextField
          name="code"
          label="Code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          placeholder="123456"
          required
          autoFocus
        />
        <SubmitButton variant="signal" className="w-full" pendingLabel="Checking…">
          Continue
        </SubmitButton>
      </ActionForm>
      <p className="mt-5 text-sm text-ink-soft">
        Lost the phone with your app? Email{" "}
        <a href="mailto:avenordigitalstudios@gmail.com" className="font-medium text-ink underline underline-offset-2">
          avenordigitalstudios@gmail.com
        </a>{" "}
        from your account&apos;s address and we&apos;ll help you back in.
      </p>
      <div className="mt-3 -ml-3">
        <SignOutButton />
      </div>
    </>
  );
}
