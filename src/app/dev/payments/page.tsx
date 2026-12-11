import { notFound } from "next/navigation";
import { DemoShell } from "@/components/demo/demo-shell";
import { CreditNotesCard } from "@/components/invoices/credit-notes-card";
import { DepositForm } from "@/components/payments/deposit-form";
import { PaymentsCard } from "@/components/payments/payments-card";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DEMO_ORG as ORG } from "@/lib/demo/hub-data";
import { setInvoiceDeposit } from "@/modules/invoices/actions";

const INVOICE = "00000000-0000-4000-8000-000000000001";

/** Local design preview of the payments and deposit cards. Never available in production. */
export default function PaymentsPreview() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <DemoShell orgId={ORG}>
      <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
        <PaymentsCard
          orgId={ORG}
          invoiceId={INVOICE}
          currency="EUR"
          totalMinor={485000}
          paidMinor={145500}
          payments={[
            { id: "00000000-0000-4000-8000-0000000000a1", amountMinor: 145500, paidOn: "2026-12-02", method: "bank", note: "Deposit" },
          ]}
          canRecord
          canRemove
          suggestedMinor={339500}
          suggestedIsDeposit={false}
          today="2026-12-11"
        />
        <div className="space-y-4">
          <PaymentsCard
            orgId={ORG}
            invoiceId={INVOICE}
            currency="EUR"
            totalMinor={485000}
            paidMinor={0}
            payments={[]}
            canRecord
            canRemove
            suggestedMinor={145500}
            suggestedIsDeposit
            today="2026-12-11"
          />
          <CreditNotesCard
            orgId={ORG}
            invoiceId={INVOICE}
            currency="EUR"
            notes={[
              { id: "00000000-0000-4000-8000-0000000000c1", number: 8, status: "issued", totalMinor: 12100 },
              { id: "00000000-0000-4000-8000-0000000000c2", number: null, status: "draft", totalMinor: 48400 },
            ]}
            canCreate
          />
          <CreditNotesCard orgId={ORG} invoiceId={INVOICE} currency="EUR" notes={[]} canCreate />
          <Card>
            <CardHeader title="Deposit" description="Ask for part of the money before you start." />
            <CardBody>
              <DepositForm action={setInvoiceDeposit} orgId={ORG} parentField="invoiceId" parentId={INVOICE} depositPercent={30} totalMinor={485000} currency="EUR" />
            </CardBody>
          </Card>
        </div>
      </div>
    </DemoShell>
  );
}
