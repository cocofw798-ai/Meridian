import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Check your email" };

export default function CheckEmailPage() {
  return (
    <>
      <h1 className="text-[30px] leading-[0.95] uppercase">Check your email</h1>
      <p className="mt-2 text-sm text-ink-soft">
        If this address can be registered, we&apos;ve sent a confirmation link to it. Open the link on this device to
        finish creating your account.
      </p>
      <p className="mt-4 text-sm text-ink-soft">
        Nothing arrived after a few minutes? Check your spam folder, or{" "}
        <Link href="/register" className="font-semibold text-ink underline decoration-signal decoration-2 underline-offset-2 hover:decoration-ink">
          try again
        </Link>
        .
      </p>
    </>
  );
}
