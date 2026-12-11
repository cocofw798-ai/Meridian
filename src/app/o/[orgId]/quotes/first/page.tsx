import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { T } from "@/components/i18n/lang-provider";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/action-form";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { createFirstQuote } from "@/modules/quotes/actions";

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="flex gap-3">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-sm font-semibold text-surface">{n}</span>
      <div className="min-w-0 flex-1 space-y-3">
        <h2 className="pt-0.5 font-semibold"><T>{title}</T></h2>
        {children}
      </div>
    </section>
  );
}

/** Customer, job, price: a sent quote with a link to share, in one screen. */
export default async function FirstQuotePage({ params }: PageProps<"/o/[orgId]/quotes/first">) {
  const { orgId } = await params;
  const { role, organization } = await getOrganizationContext(orgId);
  if (!can.writeQuotes(role)) notFound();

  // Start from the tax rate this business used last, if any.
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("quote_items")
    .select("tax_rate_bp")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const tax = last ? String(last.tax_rate_bp / 100) : "0";

  return (
    <>
      <Link href={`/o/${orgId}`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> <T>Back</T>
      </Link>
      <PageHeader title="Your first quote" description="Three questions. Then you get a link to send on WhatsApp or by email." />
      <Card className="max-w-xl">
        <CardBody className="py-5">
          <ActionForm action={createFirstQuote} className="space-y-6">
            <input type="hidden" name="organizationId" value={orgId} />
            <Step n={1} title="Who is it for?">
              <TextField name="customerName" label="Customer name" placeholder="Sarah Koster" required maxLength={200} autoComplete="off" />
              <TextField name="customerEmail" label="Their email (optional)" type="email" inputMode="email" maxLength={254} autoComplete="off" />
            </Step>
            <Step n={2} title="What is the job?">
              <TextField name="title" label="Job" placeholder="Paint the living room" hint="This is the title the customer sees." required maxLength={200} />
            </Step>
            <Step n={3} title="What does it cost?">
              <div className="grid grid-cols-[1fr_7rem] gap-3">
                <TextField name="unitPrice" label={`Price (${organization.currencyCode})`} placeholder="850" inputMode="decimal" required maxLength={20} />
                <TextField name="taxRate" label="VAT %" defaultValue={tax} inputMode="decimal" maxLength={6} />
              </div>
              <p className="text-sm text-ink-soft"><T>You can add more lines, photos and options after.</T></p>
            </Step>
            <SubmitButton className="w-full" pendingLabel="Making your quote…">
              Make my quote <Icon name="arrowRight" className="h-4 w-4" />
            </SubmitButton>
          </ActionForm>
        </CardBody>
      </Card>
    </>
  );
}
