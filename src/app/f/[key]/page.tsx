import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BusinessMark } from "@/components/documents/public-shell";
import { PublicInquiryForm } from "@/components/inquiry/inquiry-form";
import { getPublicLogo } from "@/modules/organizations/queries";
import { Logo } from "@/components/logo";
import { Skeleton } from "@/components/ui/skeleton";
import { t, translateAll } from "@/lib/i18n/public";
import { customerLocale } from "@/lib/i18n/server";
import { INQUIRY_TEXTS } from "@/lib/i18n/texts";
import { getPublicForm } from "@/modules/inquiry-forms/queries";

export const metadata: Metadata = {
  title: "Get in touch",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

async function FormCard({ params, searchParams }: PageProps<"/f/[key]">) {
  const { key } = await params;
  const [form, logo, locale] = await Promise.all([getPublicForm(key), getPublicLogo(key), customerLocale(searchParams)]);

  if (!form) {
    return (
      <div lang={locale} className="py-6 text-center">
        <p className="text-lg font-semibold">{t(locale, "This form isn't available")}</p>
        <p className="mt-1 text-sm text-ink-soft">{t(locale, "The link may be old, or the business has turned the form off.")}</p>
      </div>
    );
  }

  return (
    <div lang={locale}>
      {logo ? (
        <div className="mb-4">
          <BusinessMark name={form.organizationName} logo={logo} />
        </div>
      ) : null}
      <h1 className="text-2xl font-semibold tracking-tight">{t(locale, "Contact {business}", { business: form.organizationName })}</h1>
      <p className="mt-1 mb-6 text-sm text-ink-soft">{t(locale, "Send a message and they'll get back to you.")}</p>
      <PublicInquiryForm publicKey={key} lang={locale} texts={translateAll(locale, INQUIRY_TEXTS)} />
    </div>
  );
}

export default function PublicFormPage(props: PageProps<"/f/[key]">) {
  return (
    <div className="min-h-dvh">
      <main className="doc px-4 pt-8 pb-10 sm:pt-16">
        <div className="mx-auto w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-paper sm:p-8">
          <Suspense
            fallback={
              <div className="space-y-3">
                <Skeleton className="h-8 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-48 w-full" />
              </div>
            }
          >
            <FormCard {...props} />
          </Suspense>
        </div>
        <p className="mt-6 flex justify-center">
          <Link
            href="/"
            title="Quotes and invoices for small businesses"
            className="flex min-h-11 items-center gap-2 rounded-full px-3 text-xs text-ink-faint transition-colors hover:bg-muted hover:text-ink-soft"
          >
            Powered by <Logo className="text-xs" />
          </Link>
        </p>
      </main>
    </div>
  );
}
