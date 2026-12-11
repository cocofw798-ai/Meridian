import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicBusinessPageView } from "@/components/business-page/public-business-page";
import { PublicShell } from "@/components/documents/public-shell";
import { Icon } from "@/components/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { t } from "@/lib/i18n/public";
import { customerLocale } from "@/lib/i18n/server";
import { getBookingSlots, getPublicBusinessPage } from "@/modules/business-page/queries";

export async function generateMetadata({ params }: PageProps<"/b/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPublicBusinessPage(slug);
  if (!page) return { title: "Page not found", robots: { index: false, follow: false } };
  const description = page.headline ?? page.about?.slice(0, 160) ?? `Contact ${page.name}, see prices and book a time.`;
  return {
    title: page.area ? `${page.name} · ${page.area}` : page.name,
    description,
    robots: page.published ? { index: true, follow: true } : { index: false, follow: false },
    alternates: { canonical: `/b/${page.slug}` },
    openGraph: { title: page.name, description, images: ["/og.png"] },
  };
}

async function BusinessPage({ params, searchParams }: PageProps<"/b/[slug]">) {
  const { slug } = await params;
  const [page, locale] = await Promise.all([getPublicBusinessPage(slug), customerLocale(searchParams)]);
  if (!page) {
    return (
      <div lang={locale} className="mx-auto max-w-md rounded-3xl bg-surface p-8 text-center shadow-paper">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-muted text-ink-soft"><Icon name="globe" /></span>
        <p className="mt-4 text-lg font-semibold">{t(locale, "This page isn't available")}</p>
        <p className="mt-1 text-sm text-ink-soft">{t(locale, "The link may be mistyped, or the business has taken the page down.")}</p>
      </div>
    );
  }
  const booking = page.booking ? await getBookingSlots(page.slug) : null;
  return <PublicBusinessPageView page={page} booking={booking} locale={locale} />;
}

export default function PublicBusinessPage(props: PageProps<"/b/[slug]">) {
  return (
    <PublicShell>
      <Suspense
        fallback={
          <div className="mx-auto max-w-2xl space-y-4">
            <Skeleton className="h-56 w-full rounded-3xl" />
            <Skeleton className="h-40 w-full rounded-3xl" />
          </div>
        }
      >
        <BusinessPage {...props} />
      </Suspense>
    </PublicShell>
  );
}
