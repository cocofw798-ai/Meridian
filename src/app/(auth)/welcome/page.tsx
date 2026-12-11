import type { Metadata } from "next";
import { Suspense } from "react";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/action-form";
import { saveWelcomeName } from "@/modules/auth/actions";
import { getMyDisplayName, getProviderName } from "@/modules/auth/queries";

export const metadata: Metadata = { title: "Welcome" };

async function NameForm({ searchParams }: { searchParams: PageProps<"/welcome">["searchParams"] }) {
  const [{ next }, saved, fromProvider] = await Promise.all([searchParams, getMyDisplayName(), getProviderName()]);
  const name = saved ?? fromProvider;
  return (
    <ActionForm action={saveWelcomeName}>
      <input type="hidden" name="next" value={typeof next === "string" ? next : ""} />
      <TextField
        name="displayName"
        label="Your name"
        defaultValue={name ?? undefined}
        autoComplete="name"
        hint="Shown to your team and on the quotes you send."
        required
        maxLength={100}
      />
      <SubmitButton variant="signal" className="w-full" pendingLabel="Saving…">
        Save my name
      </SubmitButton>
    </ActionForm>
  );
}

export default function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  return (
    <>
      <p className="font-mono text-xs tracking-[0.2em] text-ink-soft uppercase">Signed in</p>
      <h1 className="mt-2 text-[30px] leading-[1.04]">What should we call you?</h1>
      <p className="mt-2 mb-5 text-sm text-ink-soft">One quick thing before your businesses.</p>
      <Suspense>
        <NameForm searchParams={searchParams} />
      </Suspense>
    </>
  );
}
