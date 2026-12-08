import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { signIn } from "@/modules/auth/actions";

export const metadata: Metadata = { title: "Sign in" };

async function LinkError({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { error } = await searchParams;
  if (error !== "link") return null;
  return <Alert tone="error">That link is invalid or has expired. Please try again.</Alert>;
}

async function NextField({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { next } = await searchParams;
  return <input type="hidden" name="next" value={typeof next === "string" ? next : ""} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-1 mb-5 text-sm text-ink-soft">Welcome back to Meridian.</p>
      <Suspense>
        <LinkError searchParams={searchParams} />
      </Suspense>
      <ActionForm action={signIn} className="mt-4">
        <Suspense>
          <NextField searchParams={searchParams} />
        </Suspense>
        <TextField name="email" label="Email" type="email" autoComplete="email" inputMode="email" required />
        <TextField name="password" label="Password" type="password" autoComplete="current-password" required />
        <SubmitButton className="w-full" pendingLabel="Signing in…">
          Sign in
        </SubmitButton>
      </ActionForm>
      <div className="mt-5 flex flex-col gap-2 text-sm">
        <Link href="/forgot-password" className="text-brand-700 hover:underline">
          Forgot your password?
        </Link>
        <p className="text-ink-soft">
          New to Meridian?{" "}
          <Link href="/register" className="font-medium text-brand-700 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </>
  );
}
