import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/action-form";
import { isReferralCode } from "@/lib/referral";
import { getReferralInvite } from "@/modules/referrals/queries";
import { signUp } from "@/modules/auth/actions";
import { GoogleButton } from "@/components/auth/google-button";

export const metadata: Metadata = { title: "Create account" };

async function NextField({ searchParams }: { searchParams: PageProps<"/register">["searchParams"] }) {
  const { next, ref } = await searchParams;
  return (
    <>
      <input type="hidden" name="next" value={typeof next === "string" ? next : ""} />
      {isReferralCode(ref) ? <input type="hidden" name="ref" value={ref} /> : null}
    </>
  );
}

/** "Invited by …" when they came through a business's invite link. */
async function InvitedBy({ searchParams }: { searchParams: PageProps<"/register">["searchParams"] }) {
  const { ref } = await searchParams;
  const name = await getReferralInvite(ref);
  if (!name) return null;
  return (
    <p className="mb-4 inline-flex max-w-full items-center gap-2 rounded-full bg-brand-50 py-1 pr-3 pl-1 text-sm text-brand-800 ring-1 ring-brand-100">
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-600 text-white">
        <Icon name="sparkles" className="h-3.5 w-3.5" />
      </span>
      <span className="truncate">
        Invited by <span className="font-semibold">{name}</span>
      </span>
    </p>
  );
}

async function Google({ searchParams }: { searchParams: PageProps<"/register">["searchParams"] }) {
  const { next, ref } = await searchParams;
  return <GoogleButton next={typeof next === "string" ? next : undefined} refCode={isReferralCode(ref) ? ref : undefined} />;
}

export default function RegisterPage({ searchParams }: PageProps<"/register">) {
  return (
    <>
      <Suspense>
        <InvitedBy searchParams={searchParams} />
      </Suspense>
      <h1 className="text-[30px] leading-[1.04]">Create your account</h1>
      <p className="mt-1 mb-5 text-sm text-ink-soft">You&apos;ll confirm your email before signing in.</p>
      <Suspense>
        <Google searchParams={searchParams} />
      </Suspense>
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
