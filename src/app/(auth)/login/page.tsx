import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { signIn } from "@/modules/auth/actions";
import { GoogleButton } from "@/components/auth/google-button";

export const metadata: Metadata = { title: "Sign in" };

async function LinkError({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { error } = await searchParams;
  if (error === "google") return <Alert tone="error">Google sign-in didn&apos;t work just now. Please try again or use your email.</Alert>;
  if (error !== "link") return null;
  return <Alert tone="error">That link is invalid or has expired. Please try again.</Alert>;
}

async function Google({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { next } = await searchParams;
  return <GoogleButton next={typeof next === "string" ? next : undefined} />;
}

async function NextField({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { next } = await searchParams;
  return <input type="hidden" name="next" value={typeof next === "string" ? next : ""} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <h1 className="text-[30px] leading-[1.04]">Sign in</h1>
      <p className="mt-1 mb-5 text-sm text-ink-soft">Welcome back to Meridian.</p>
      <Suspense>
        <LinkError searchParams={searchParams} />
      </Suspense>
      <Suspense>
        <Google searchParams={searchParams} />
      </Suspense>
      <ActionForm action={signIn} className="mt-4">
        <Suspense>
          <NextField searchParams={searchParams} />
        </Suspense>
        <TextField name="email" label="Email" type="email" autoComplete="email" inputMode="email" required />
        <TextField name="password" label="Password" type="password" autoComplete="current-password" required />
        <SubmitButton variant="signal" className="w-full" pendingLabel="Signing in…">
          Sign in
        </SubmitButton>
      </ActionForm>
      <div className="mt-5 flex flex-col gap-2 text-sm">
        <Link href="/forgot-password" className="w-fit font-medium text-ink underline decoration-ink/30 underline-offset-2 hover:decoration-ink">
          Forgot your password?
        </Link>
        <p className="text-ink-soft">
          New to Meridian?{" "}
          <Link href="/register" className="font-semibold text-ink underline decoration-signal decoration-2 underline-offset-2 hover:decoration-ink">
            Create an account
          </Link>
        </p>
      </div>
    </>
  );
}
