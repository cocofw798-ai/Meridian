import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/action-form";
import { signUp } from "@/modules/auth/actions";

export const metadata: Metadata = { title: "Create account" };

async function NextField({ searchParams }: { searchParams: PageProps<"/register">["searchParams"] }) {
  const { next } = await searchParams;
  return <input type="hidden" name="next" value={typeof next === "string" ? next : ""} />;
}

export default function RegisterPage({ searchParams }: PageProps<"/register">) {
  return (
    <>
      <h1 className="text-[30px] leading-[0.95] uppercase">Create your account</h1>
      <p className="mt-1 mb-5 text-sm text-ink-soft">You&apos;ll confirm your email before signing in.</p>
      <ActionForm action={signUp}>
        <Suspense>
          <NextField searchParams={searchParams} />
        </Suspense>
        <TextField name="displayName" label="Your name" autoComplete="name" required maxLength={100} />
        <TextField name="email" label="Email" type="email" autoComplete="email" inputMode="email" required />
        <TextField
          name="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 10 characters."
          required
          minLength={10}
          maxLength={72}
        />
        <SubmitButton variant="signal" className="w-full" pendingLabel="Creating account…">
          Create account
        </SubmitButton>
        <p className="text-xs leading-relaxed text-ink-soft">
          By creating an account you agree to the{" "}
          <Link href="/terms" className="font-semibold text-ink underline underline-offset-2">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="font-semibold text-ink underline underline-offset-2">
            Privacy policy
          </Link>
          .
        </p>
      </ActionForm>
      <p className="mt-5 text-sm text-ink-soft">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-ink underline decoration-signal decoration-2 underline-offset-2 hover:decoration-ink">
          Sign in
        </Link>
      </p>
    </>
  );
}
