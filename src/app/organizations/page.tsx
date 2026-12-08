import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { Icon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS } from "@/lib/permissions";
import { listMyOrganizations } from "@/modules/organizations/queries";

export const metadata: Metadata = { title: "Your organizations" };

async function OrganizationList() {
  const orgs = await listMyOrganizations();

  if (orgs.length === 0) {
    return (
      <Card>
        <EmptyState
          icon="building"
          title="You're not part of an organization yet"
          description="Create one for your business. If a colleague invited you, open the invitation link they sent."
          action={<ButtonLink href="/organizations/new">Create organization</ButtonLink>}
        />
      </Card>
    );
  }

  return (
    <Card>
      <ul className="divide-y divide-line/70">
        {orgs.map((org) => (
          <li key={org.id}>
            <Link
              href={`/o/${org.id}`}
              className="flex min-h-16 items-center gap-3 px-4 py-3.5 hover:bg-muted/60 sm:px-5"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-chrome font-bold text-brand-400">
                {org.name.trim().charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{org.name}</span>
                <span className="block text-sm text-ink-soft">
                  {org.currencyCode} · {org.timezone.replaceAll("_", " ")}
                </span>
              </span>
              <Badge tone={org.role === "owner" ? "brand" : "neutral"}>{ROLE_LABELS[org.role]}</Badge>
              <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function OrganizationsPage() {
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-2xl px-4 py-8 md:py-12">
        <PageHeader
          title="Your organizations"
          action={
            <ButtonLink href="/organizations/new" variant="secondary">
              New organization
            </ButtonLink>
          }
        />
        <Suspense fallback={<PageSkeleton />}>
          <OrganizationList />
        </Suspense>
      </main>
    </>
  );
}
