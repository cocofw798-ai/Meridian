import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { ButtonLink } from "@/components/ui/button";
import { acceptReferral } from "@/modules/referrals/actions";

const POINTS = [
  "Quotes your customers accept with one tap",
  "Invoices with a scan-to-pay code",
  "Every inquiry in one list, on your phone",
];

/** What someone sees when they open a business's invite link. */
export function InviteLanding({ name, code, signedIn }: { name: string; code: string; signedIn: boolean }) {
  return (
    <>
      <p className="mb-4 inline-flex max-w-full items-center gap-2 rounded-full bg-brand-50 py-1 pr-3 pl-1 text-sm text-brand-800 ring-1 ring-brand-100">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-600 text-white">
          <Icon name="sparkles" className="h-3.5 w-3.5" />
        </span>
        <span className="truncate">An invite from {name}</span>
      </p>
      <h1 className="text-[30px] leading-[1.04]">{name} invited you to Meridian</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
        The simple app {name} uses for leads, quotes and invoices. Everything is included, free, while Meridian is in early access.
      </p>
      <ul className="mt-5 space-y-2.5">
        {POINTS.map((p) => (
          <li key={p} className="flex gap-2.5 text-[15px] leading-snug">
            <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700">
              <Icon name="check" className="h-3 w-3" />
            </span>
            {p}
          </li>
        ))}
      </ul>
      <div className="mt-6">
        {signedIn ? (
          <ActionForm action={acceptReferral}>
            <input type="hidden" name="code" value={code} />
            <SubmitButton variant="signal" className="w-full" pendingLabel="One moment…">
              Build your business <Icon name="arrowRight" className="h-4 w-4" />
            </SubmitButton>
          </ActionForm>
        ) : (
          <ButtonLink href={`/register?ref=${code}`} variant="signal" className="w-full">
            Create your free account <Icon name="arrowRight" className="h-4 w-4" />
          </ButtonLink>
        )}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-ink-soft">
        When you build your business, {name} sees its name, the day it joined and whether it has sent its first quote or invoice. Nothing
        else. See the{" "}
        <Link href="/privacy" className="font-semibold text-ink underline underline-offset-2">
          <T>Privacy policy</T>
        </Link>
        .
      </p>
      {signedIn ? null : (
        <p className="mt-5 text-sm text-ink-soft">
          Already have an account?{" "}
          <Link href={`/login?next=/r/${code}`} className="font-semibold text-ink underline decoration-signal decoration-2 underline-offset-2 hover:decoration-ink">
            <T>Sign in</T>
          </Link>
        </p>
      )}
    </>
  );
}
