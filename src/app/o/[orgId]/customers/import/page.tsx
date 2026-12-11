import { T } from "@/components/i18n/lang-provider";
import type { Metadata } from "next";
import Link from "next/link";
import { ContactImport } from "@/components/contacts/contact-import";
import { Icon } from "@/components/icons";
import { Alert } from "@/components/ui/alert";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { getOrganizationContext } from "@/modules/organizations/queries";

export const metadata: Metadata = { title: "Import customers" };

export default async function ImportCustomersPage({ params }: PageProps<"/o/[orgId]/customers/import">) {
  const { orgId } = await params;
  const { role } = await getOrganizationContext(orgId);
  return (
    <>
      <Link href={`/o/${orgId}/customers`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> <T>Customers</T>
      </Link>
      <PageHeader title="Import customers" description="Bring your customer list over in one go. People already in Meridian are skipped." />
      <Card className="max-w-2xl">
        <CardBody>{can.writeContacts(role) ? <ContactImport orgId={orgId} /> : <Alert tone="info"><T>Only people who can add customers can import them.</T></Alert>}</CardBody>
      </Card>
    </>
  );
}
