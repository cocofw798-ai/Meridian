import type { Metadata } from "next";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { PublicShell, SentWith } from "@/components/documents/public-shell";
import { PublicQuoteView } from "@/components/quotes/public-quote-view";
import { Skeleton } from "@/components/ui/skeleton";
import { getPublicPhotos } from "@/modules/photos/queries";
import { t } from "@/lib/i18n/public";
import { customerLocale } from "@/lib/i18n/server";
import { getPublicBranding, getPublicLogo } from "@/modules/organizations/queries";
import { getPublicQuote } from "@/modules/quotes/queries";
import { getPublicBalance } from "@/modules/invoices/queries";

export const metadata: Metadata = {
  title: "Your quote",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
  openGraph: { title: "Your quote", description: "View the details and accept it in one tap.", images: ["/og.png"] },
};

async function QuoteDocument({ params, searchParams }: PageProps<"/q/[key]">) {
  const { key } = await params;
  const [q, logo, locale, brand, balance, photos] = await Promise.all([
    getPublicQuote(key),
    getPublicLogo(key),
    customerLocale(searchParams),
    getPublicBranding(key),
    getPublicBalance(key),
    getPublicPhotos(key),
  ]);

  if (!q) {
    return (
      <div lang={locale} className="mx-auto max-w-md rounded-3xl bg-surface p-8 text-center shadow-paper">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-muted text-ink-soft"><Icon name="quote" /></span>
        <p className="mt-4 text-lg font-semibold">{t(locale, "This quote isn't available")}</p>
        <p className="mt-1 text-sm text-ink-soft">
          {t(locale, "The link may be old, or the business is revising it. Please contact them for an up-to-date link.")}
        </p>
      </div>
    );
  }

  return (
    <>
      <PublicQuoteView q={q} publicKey={key} logo={logo} locale={locale} brandColor={brand.brandColor} depositPercent={balance?.deposit_percent ?? null} photos={photos} />
      {brand.sentWith ? <SentWith label={t(locale, "Sent with")} /> : null}
    </>
  );
}

export default function PublicQuotePage(props: PageProps<"/q/[key]">) {
  return (
    <PublicShell>
        <Suspense
          fallback={
            <div className="mx-auto max-w-2xl space-y-4">
              <Skeleton className="h-8 w-1/2 bg-white/10" />
              <Skeleton className="h-96 w-full rounded-3xl" />
            </div>
          }
        >
          <QuoteDocument {...props} />
        </Suspense>
    </PublicShell>
  );
}
