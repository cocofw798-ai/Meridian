import { T } from "@/components/i18n/lang-provider";
import type { Metadata } from "next";
import { BookingsView } from "@/components/bookings/bookings-view";
import { Icon } from "@/components/icons";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { buildBookingsOverview } from "@/modules/business-page/bookings-list";
import { listBookings } from "@/modules/business-page/queries";
import { nowMs } from "@/modules/jobs/list";
import { getOrganizationContext } from "@/modules/organizations/queries";

export const metadata: Metadata = { title: "Bookings" };

export default async function BookingsPage({ params }: PageProps<"/o/[orgId]/bookings">) {
  const { orgId } = await params;
  const { organization, role } = await getOrganizationContext(orgId);
  const tz = organization.timezone;
  const { ready, bookings } = await listBookings(orgId);
  const now = nowMs();
  const settingsHref = `/o/${orgId}/website#booking`;

  return (
    <>
      <PageHeader
        title="Bookings"
        description="Times customers booked on your page."
        action={
          <ButtonLink href={settingsHref} variant="secondary" size="sm">
            <Icon name="settings" className="h-4 w-4" /> <T>Booking settings</T>
          </ButtonLink>
        }
      />
      {!ready ? (
        <Alert tone="info"><T>Online booking is almost ready. It switches on after the next database update.</T></Alert>
      ) : bookings.length === 0 ? (
        <EmptyState
          icon="clock"
          title="No bookings yet"
          description="Turn on online booking and share your page. Bookings show up here and as new leads."
          action={<ButtonLink href={settingsHref}><T>Set up booking</T></ButtonLink>}
        />
      ) : (
        <BookingsView
          d={{
            orgId,
            business: organization.name,
            timeZone: tz,
            now,
            overview: buildBookingsOverview(bookings, now, tz),
            canWrite: can.writeQuotes(role),
            settingsHref,
          }}
        />
      )}
    </>
  );
}
