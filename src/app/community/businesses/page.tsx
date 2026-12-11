import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
import { PageSkeleton } from "@/components/ui/skeleton";
import { listDirectory } from "@/modules/business-page/queries";

export const metadata: Metadata = { title: "Businesses" };

async function Directory({ searchParams }: { searchParams: PageProps<"/community/businesses">["searchParams"] }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";
  const list = await listDirectory(q);

  return (
    <>
      <header className="animate-enter">
        <h1 className="text-[34px] leading-[1.04] sm:text-5xl">Find a business.</h1>
        <p className="mt-2 max-w-xl text-[15px] text-ink-soft">
          Businesses on Meridian that chose to be listed. Search by trade or town, then book or ask for a quote on their page.
        </p>
      </header>

      <form role="search" className="mt-6 flex items-center gap-3">
        <div className="relative min-w-0 flex-1">
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            maxLength={60}
            placeholder="Plumber, cleaning, Utrecht…"
            aria-label="Search businesses"
            className="block min-h-12 w-full rounded-xl border border-line bg-surface pr-3 pl-11 text-base text-ink shadow-soft-sm placeholder:text-ink-faint focus:border-brand-500 focus:shadow-[0_0_0_4px_rgb(16_185_129/0.15)] focus:outline-none sm:text-sm"
          />
        </div>
        <button type="submit" className="inline-flex min-h-12 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-ink shadow-soft-sm hover:bg-primary-hover">
          Search
        </button>
      </form>

      {list === null ? (
        <div className="mt-6 rounded-2xl border border-dashed border-ink/20">
          <EmptyState icon="building" title="The directory opens soon." description="It's being switched on. Check back later today." />
        </div>
      ) : list.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-ink/20">
          <EmptyState
            icon="building"
            title={q ? "No business matches that yet." : "No businesses listed yet."}
            description={q ? "Try a shorter word, or a town instead." : "Have a business? Publish your page under Your page and tick “List it in the Meridian directory”."}
          />
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((b) => (
            <li key={b.slug}>
              <Link href={`/b/${b.slug}`} className="lift flex h-full flex-col rounded-2xl border border-line bg-surface p-4 shadow-card">
                <span className="flex items-center gap-3">
                  {b.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={b.logo} alt="" className="h-12 w-12 shrink-0 rounded-xl border border-line bg-white object-contain p-1" />
                  ) : (
                    <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-ink text-lg font-semibold text-surface">
                      {b.name.trim().charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{b.name}</span>
                    {b.area ? (
                      <span className="flex items-center gap-1 truncate text-sm text-ink-soft">
                        <Icon name="mapPin" className="h-3.5 w-3.5 shrink-0" /> {b.area}
                      </span>
                    ) : null}
                  </span>
                </span>
                {b.headline ? <span className="mt-3 line-clamp-2 text-sm text-ink-soft">{b.headline}</span> : null}
                <span className="mt-auto flex items-center gap-2 pt-4 text-sm font-medium">
                  {b.booking ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs text-brand-800 ring-1 ring-brand-200">
                      <Icon name="clock" className="h-3.5 w-3.5" /> Books online
                    </span>
                  ) : null}
                  <span className="ml-auto inline-flex items-center gap-1 text-ink">
                    View page <Icon name="arrowRight" className="h-4 w-4" />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function BusinessesPage({ searchParams }: PageProps<"/community/businesses">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Directory searchParams={searchParams} />
    </Suspense>
  );
}
