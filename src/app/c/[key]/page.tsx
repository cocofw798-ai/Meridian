import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicShell } from "@/components/documents/public-shell";
import { Icon } from "@/components/icons";
import { CustomerPortalView } from "@/components/portal/customer-portal-view";
import { Skeleton } from "@/components/ui/skeleton";
import { t } from "@/lib/i18n/public";
import { customerLocale } from "@/lib/i18n/server";
import { getCustomerPortal } from "@/modules/portal/queries";

export const metadata: Metadata = {
  title: "Your quotes and invoices",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

async function Portal({ params, searchParams }: PageProps<"/c/[key]">) {
  const { key } = await params;
  const [portal, locale] = await Promise.all([getCustomerPortal(key), customerLocale(searchParams)]);
  if (!portal) {
    return (
      <div lang={locale} className="mx-auto max-w-md rounded-3xl bg-surface p-8 text-center shadow-paper">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-muted text-ink-soft"><Icon name="list" /></span>
        <p className="mt-4 text-lg font-semibold">{t(locale, "This page isn't available")}</p>
        <p className="mt-1 text-sm text-ink-soft">{t(locale, "The link may be old, or the business is revising it. Please contact them for an up-to-date link.")}</p>
      </div>
    );
  }
  return <CustomerPortalView portal={portal} locale={locale} />;
}

export default function CustomerPortalPage(props: PageProps<"/c/[key]">) {
  return (
    <PublicShell>
      <Suspense fallback={<Skeleton className="mx-auto h-96 max-w-2xl rounded-3xl" />}>
        <Portal {...props} />
      </Suspense>
    </PublicShell>
  );
}
