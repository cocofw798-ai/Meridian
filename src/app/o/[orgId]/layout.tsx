import Link from "next/link";
import { Suspense } from "react";
import { BottomNav, SideNav } from "@/components/org/org-nav";
import { TopBar } from "@/components/top-bar";
import { PageSkeleton } from "@/components/ui/skeleton";
import { getOrganizationContext } from "@/modules/organizations/queries";

async function OrgSwitcher({ params }: { params: LayoutProps<"/o/[orgId]">["params"] }) {
  const { orgId } = await params;
  const { organization } = await getOrganizationContext(orgId);
  return (
    <Link
      href="/organizations"
      className="flex min-h-11 max-w-[40vw] items-center gap-1 rounded-lg px-2 text-sm font-medium text-ink hover:bg-muted sm:max-w-xs"
      title="Switch organization"
    >
      <span className="truncate">{organization.name}</span>
      <svg viewBox="0 0 20 20" aria-hidden className="h-4 w-4 shrink-0 text-ink-faint" fill="currentColor">
        <path d="M10 3 6 7h8zm0 14 4-4H6z" />
      </svg>
    </Link>
  );
}

async function Navigation({ params, variant }: { params: LayoutProps<"/o/[orgId]">["params"]; variant: "side" | "bottom" }) {
  const { orgId } = await params;
  // Throws notFound() for anyone who is not a member of this organization.
  await getOrganizationContext(orgId);
  return variant === "side" ? <SideNav orgId={orgId} /> : <BottomNav orgId={orgId} />;
}

export default function OrganizationLayout({ children, params }: LayoutProps<"/o/[orgId]">) {
  return (
    <>
      <TopBar>
        <Suspense>
          <OrgSwitcher params={params} />
        </Suspense>
      </TopBar>
      <div className="mx-auto flex max-w-5xl gap-8 px-4 pt-6 pb-24 md:pb-10">
        <Suspense fallback={<div className="hidden w-52 md:block" />}>
          <Navigation params={params} variant="side" />
        </Suspense>
        <main className="min-w-0 flex-1">
          <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
        </main>
      </div>
      <Suspense>
        <Navigation params={params} variant="bottom" />
      </Suspense>
    </>
  );
}
