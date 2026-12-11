import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicShell, SentWith } from "@/components/documents/public-shell";
import { Icon } from "@/components/icons";
import { PublicInvoiceView } from "@/components/invoices/public-invoice-view";
import { Skeleton } from "@/components/ui/skeleton";
import { getPublicPhotos } from "@/modules/photos/queries";
import { t } from "@/lib/i18n/public";
import { customerLocale } from "@/lib/i18n/server";
import { getPublicBalance, getPublicInvoice } from "@/modules/invoices/queries";
import { getPublicBranding, getPublicLogo } from "@/modules/organizations/queries";

export const metadata: Metadata = {
  title: "Your invoice",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
  openGraph: { title: "Your invoice", description: "View the invoice and how to pay.", images: ["/og.png"] },
};

async function InvoiceDocument({ params, searchParams }: PageProps<"/i/[key]">) {
  const { key } = await params;
  const [inv, logo, locale, brand, balance, photos] = await Promise.all([
    getPublicInvoice(key),
    getPublicLogo(key),
    customerLocale(searchParams),
    getPublicBranding(key),
    getPublicBalance(key),
    getPublicPhotos(key),
  ]);
  const tr = (text: string, vars?: Record<string, string | number>) => t(locale, text, vars);

  if (!inv) {
    return (
      <div lang={locale} className="mx-auto max-w-md rounded-3xl bg-surface p-8 text-center shadow-paper">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-muted text-ink-soft"><Icon name="receipt" /></span>
        <p className="mt-4 text-lg font-semibold">{tr("This invoice isn't available")}</p>
        <p className="mt-1 text-sm text-ink-soft">{tr("The link may be old, or the business is revising it. Please contact them for an up-to-date link.")}</p>
      </div>
    );
  }

  return (
    <>
      <PublicInvoiceView inv={inv} publicKey={key} logo={logo} locale={locale} brandColor={brand.brandColor} paymentLink={brand.paymentLink} balance={balance} photos={photos} reviewLink={brand.reviewLink} />
      {brand.sentWith ? <SentWith label={tr("Sent with")} /> : null}
    </>
  );
}

export default function PublicInvoicePage(props: PageProps<"/i/[key]">) {
  return (
    <PublicShell>
        <Suspense
          fallback={
            <div className="mx-auto max-w-2xl space-y-4">
              <Skeleton className="h-8 w-1/2" />
              <Skeleton className="h-96 w-full rounded-3xl" />
            </div>
          }
        >
          <InvoiceDocument {...props} />
        </Suspense>
    </PublicShell>
  );
}
