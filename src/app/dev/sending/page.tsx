import { connection } from "next/server";
import { Suspense } from "react";
import { SendToCustomer } from "@/components/documents/send-to-customer";
import { isLocale } from "@/lib/i18n/public";
import { buildEmail, buildSms, type MessageInput } from "@/modules/sending/messages";

const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

/** Preview of sending to customers with made-up data (local development only). */
async function Preview({ searchParams }: { searchParams: PageProps<"/dev/sending">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const locale = isLocale(sp.lang) ? sp.lang : "en";
  const base = { business: "Koster Tiling", businessPhone: "+31 6 1234 5678", customerName: "Lisa de Vries", timeZone: "Europe/Amsterdam", locale };
  const samples: { name: string; input: MessageInput }[] = [
    { name: "Invoice", input: { ...base, kind: { type: "invoice", label: "INV-0012", title: "Bathroom tiles", overdueSince: null }, url: "https://example.com/i/abc" } },
    { name: "Overdue reminder", input: { ...base, kind: { type: "invoice", label: "INV-0012", title: "Bathroom tiles", overdueSince: "2026-12-01" }, url: "https://example.com/i/abc" } },
    { name: "Quote reminder", input: { ...base, kind: { type: "quote", title: "Kitchen splashback", reminder: true }, url: "https://example.com/q/abc" } },
    { name: "Booking tomorrow", input: { ...base, kind: { type: "booking", startsAt: "2026-12-12T09:30:00Z" }, url: null } },
  ];
  return (
    <main className="mx-auto max-w-xl space-y-6 p-4">
      <section className="relative overflow-hidden rounded-2xl bg-chrome p-5 text-white">
        <p className="font-semibold">Waiting for payment</p>
        <SendToCustomer
          orgId="00000000-0000-4000-8000-000000000001"
          kind="invoice"
          id="00000000-0000-4000-8000-000000000002"
          email="lisa@example.com"
          phone="+31 6 9876 5432"
          channels={{ email: true, sms: true }}
          timeZone="Europe/Amsterdam"
          canSend
          sent={[
            { id: "a", channel: "email", recipient: "lisa@example.com", status: "sent", automatic: true, error: null, createdAt: ago(60 * 26) },
            { id: "b", channel: "sms", recipient: "+31 6 9876 5432", status: "failed", automatic: false, error: "The text-message service rejected the number", createdAt: ago(90) },
            { id: "c", channel: "email", recipient: "lisa@example.com", status: "sent", automatic: false, error: null, createdAt: ago(5) },
          ]}
        />
      </section>
      {samples.map(({ name, input }) => {
        const email = buildEmail(input);
        return (
          <section key={name} className="space-y-2">
            <h2 className="font-semibold">{name}</h2>
            <p className="text-sm"><b>Subject:</b> {email.subject}</p>
            <iframe title={name} srcDoc={email.html} className="h-[420px] w-full rounded-xl border border-line bg-white" />
            <p className="rounded-xl bg-muted p-3 text-sm"><b>Text message:</b> {buildSms(input)}</p>
          </section>
        );
      })}
    </main>
  );
}

export default function SendingPreview(props: PageProps<"/dev/sending">) {
  return (
    <Suspense>
      <Preview searchParams={props.searchParams} />
    </Suspense>
  );
}
