import { t, type Locale } from "@/lib/i18n/public";
import type { PublicBusiness } from "@/modules/organizations/schema";

/** "From" (the business) and, for invoices, "Bill to" (the customer), as on a paper invoice. */
export function Parties({
  organizationName,
  business,
  customer,
  locale = "en",
}: {
  organizationName: string;
  business?: PublicBusiness;
  customer?: { name: string; address?: string | null };
  locale?: Locale;
}) {
  const b = business;
  const hasBusiness = Boolean(b && (b.address || b.tax_id || b.phone || b.email));
  if (!hasBusiness && !customer?.address) return null;
  return (
    <div className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
      {hasBusiness && b ? (
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-ink-faint uppercase">{t(locale, "From")}</p>
          <p className="mt-1 font-medium">{organizationName}</p>
          {b.address ? <p className="whitespace-pre-line text-ink-soft break-words">{b.address}</p> : null}
          {b.tax_id ? <p className="text-ink-soft">{t(locale, "VAT / Reg. no. {id}", { id: b.tax_id })}</p> : null}
          {b.phone ? (
            <a href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} className="block text-brand-700 hover:underline print:text-ink">{b.phone}</a>
          ) : null}
          {b.email ? (
            <a href={`mailto:${b.email}`} className="block break-all text-brand-700 hover:underline print:text-ink">{b.email}</a>
          ) : null}
        </div>
      ) : null}
      {customer ? (
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-ink-faint uppercase">{t(locale, "Bill to")}</p>
          <p className="mt-1 font-medium">{customer.name}</p>
          {customer.address ? <p className="whitespace-pre-line text-ink-soft break-words">{customer.address}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
