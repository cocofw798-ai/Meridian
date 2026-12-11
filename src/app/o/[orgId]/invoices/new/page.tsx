import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Icon } from "@/components/icons";
import { InvoiceFields } from "@/components/invoices/invoice-fields";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { PlanUsageNotice } from "@/components/billing/plan-usage-notice";
import { can } from "@/lib/permissions";
import { getContact } from "@/modules/contacts/queries";
import { createInvoice } from "@/modules/invoices/actions";
import { getDocumentDefaults, getOrganizationContext, getPaymentSettings } from "@/modules/organizations/queries";

export default async function NewInvoicePage({ params, searchParams }: PageProps<"/o/[orgId]/invoices/new">) {
  const { orgId } = await params;
  const { contact: contactParam } = await searchParams;
  const { role } = await getOrganizationContext(orgId);
  if (!can.writeInvoices(role)) notFound();
  const contactId = z.uuid().safeParse(contactParam).data;
  const [contact, payment, defaults] = await Promise.all([
    contactId ? getContact(orgId, contactId) : null,
    getPaymentSettings(orgId),
    getDocumentDefaults(orgId, false),
  ]);

  return (
    <>
      <Link href={contact ? `/o/${orgId}/customers/${contact.id}` : `/o/${orgId}/invoices`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> <T>Back</T>
      </Link>
      <PageHeader title="New invoice" description="Tip: you can also turn an accepted quote into an invoice in one tap." />
      <PlanUsageNotice orgId={orgId} kind="invoice" />
      <Card className="max-w-xl">
        <CardBody>
          <ActionForm action={createInvoice}>
            <input type="hidden" name="organizationId" value={orgId} />
            <input type="hidden" name="contactId" value={contact?.id ?? ""} />
            <InvoiceFields termsDays={payment.termsDays} defaults={{ customerName: contact?.name, customerEmail: contact?.email, notes: defaults.invoiceNotes }} />
            <SubmitButton className="w-full sm:w-auto" pendingLabel="Creating…">
              Continue to lines <Icon name="arrowRight" className="h-4 w-4" />
            </SubmitButton>
          </ActionForm>
        </CardBody>
      </Card>
    </>
  );
}
