import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";

async function RedirectIfSignedIn() {
  if (await getCurrentUser()) redirect("/organizations");
  return null;
}

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col px-5 py-8">
      <Suspense>
        <RedirectIfSignedIn />
      </Suspense>
      <Logo className="text-lg" />
      <div className="my-auto py-16">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          From first inquiry to paid invoice, in one place.
        </h1>
        <p className="mt-4 text-ink-soft">
          Meridian helps small teams keep track of customers and the work they do for them. We&apos;re building it one
          solid piece at a time.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/register">Create an account</ButtonLink>
          <ButtonLink href="/login" variant="secondary">
            Sign in
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
