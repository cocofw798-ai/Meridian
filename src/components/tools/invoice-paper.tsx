import { formatMoney, formatPercent, formatQuantity } from "@/lib/money";
import { KINDS, type DocKind } from "@/modules/tools/doc-kinds";
import { PAPER_LABELS } from "@/modules/tools/paper-labels";
import { computeInvoice, showDate, type InvoiceDraft } from "@/modules/tools/invoice-draft";

/**
 * The invoice as it prints, for the free invoice maker and the example pages.
 * No hooks, so it renders on the server too.
 */
export function InvoicePaper({ draft, siteHost, kind = "invoice" }: { draft: InvoiceDraft; siteHost?: string; kind?: DocKind }) {
  const lang = kind === "invoice" ? (draft.lang ?? "en") : "en";
  const P = PAPER_LABELS[lang];
  // Invoices print in the draft's language; quotes and receipts in English.
  const k =
    kind === "invoice"
      ? { ...KINDS.invoice, title: P.title, customer: P.customer, firstDate: P.firstDate, secondDate: P.secondDate, totalLabel: P.total, notesHeading: P.notesHeading, badge: P.badge }
      : KINDS[kind];
  const inv = computeInvoice(draft);
  const money = (minor: number) => formatMoney(minor, draft.currency);
  const fromName = draft.from.name.trim();
  const toName = draft.to.name.trim();

  return (
    <article className="invoice-paper rounded-2xl bg-white p-5 text-[13px] leading-relaxed text-zinc-900 shadow-paper sm:p-8 sm:text-sm print:rounded-none print:p-0 print:shadow-none">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-display text-xl leading-tight font-semibold break-words sm:text-2xl">{fromName || <span className="text-zinc-400">Your business</span>}</p>
          {draft.from.details.trim() ? <p className="mt-1 whitespace-pre-line text-zinc-600">{draft.from.details.trim()}</p> : null}
        </div>
        <div className="text-left sm:text-right">
          <p className="font-display text-3xl leading-none tracking-tight sm:text-4xl">{k.title}</p>
          {k.stamp ? <p className="mt-2 inline-block rounded-md border-2 border-emerald-600 px-2 py-0.5 text-xs font-bold tracking-[0.2em] text-emerald-700 uppercase">{k.stamp}</p> : null}
          <p className="mt-2 font-mono text-xs text-zinc-500">{P.number} {draft.number.trim() || "—"}</p>
        </div>
      </header>

      <div className="mt-6 grid gap-4 sm:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0">
          <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-500 uppercase">{k.customer}</p>
          <p className="mt-1 font-semibold break-words">{toName || <span className="font-normal text-zinc-400">Customer name</span>}</p>
          {draft.to.details.trim() ? <p className="whitespace-pre-line text-zinc-600">{draft.to.details.trim()}</p> : null}
        </div>
        <dl className="grid grid-cols-2 gap-3 rounded-xl bg-zinc-100 p-3 sm:grid-cols-1 sm:gap-1.5 print:bg-transparent print:p-0">
          <div className="sm:flex sm:justify-between sm:gap-3"><dt className="text-zinc-500">{k.firstDate}</dt><dd className="font-medium">{showDate(draft.issueDate, lang)}</dd></div>
          {k.secondDate ? <div className="sm:flex sm:justify-between sm:gap-3"><dt className="text-zinc-500">{k.secondDate}</dt><dd className="font-medium">{showDate(draft.dueDate, lang)}</dd></div> : null}
        </dl>
      </div>

      <table className="mt-6 w-full border-collapse">
        <thead>
          <tr className="border-b border-zinc-300 text-left text-[11px] tracking-[0.1em] text-zinc-500 uppercase">
            <th className="py-2 pr-2 font-medium">{P.description}</th>
            <th className="hidden py-2 pr-2 text-right font-medium sm:table-cell print:table-cell">{P.qty}</th>
            <th className="hidden py-2 pr-2 text-right font-medium sm:table-cell print:table-cell">{P.price}</th>
            <th className="hidden py-2 pr-2 text-right font-medium sm:table-cell print:table-cell">{P.vat}</th>
            <th className="py-2 text-right font-medium">{P.amount}</th>
          </tr>
        </thead>
        <tbody>
          {inv.lines.length === 0 ? (
            <tr className="border-b border-zinc-200">
              <td colSpan={5} className="py-4 text-zinc-400">Your work and prices appear here.</td>
            </tr>
          ) : (
            inv.lines.map((l) => (
              <tr key={l.id} className="border-b border-zinc-200 align-top break-inside-avoid">
                <td className="py-2.5 pr-2">
                  <p className="break-words whitespace-pre-line">{l.description || <span className="text-zinc-400">—</span>}</p>
                  <p className="text-xs text-zinc-500 tabular-nums sm:hidden print:hidden">
                    {l.quantity ? formatQuantity(l.quantity) : "?"} × {l.priceMinor !== null ? money(l.priceMinor) : "?"}
                    {l.vatBp ? ` · ${formatPercent(l.vatBp)} ${P.vat}` : ""}
                  </p>
                </td>
                <td className="hidden py-2.5 pr-2 text-right tabular-nums sm:table-cell print:table-cell">{l.quantity ? formatQuantity(l.quantity) : "?"}</td>
                <td className="hidden py-2.5 pr-2 text-right tabular-nums sm:table-cell print:table-cell">{l.priceMinor !== null ? money(l.priceMinor) : "?"}</td>
                <td className="hidden py-2.5 pr-2 text-right tabular-nums sm:table-cell print:table-cell">{l.vatBp ? formatPercent(l.vatBp) : "0%"}</td>
                <td className="py-2.5 text-right font-medium tabular-nums">{money(l.subtotalMinor)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className="mt-4 ml-auto max-w-xs space-y-1.5 break-inside-avoid">
        <p className="flex justify-between text-zinc-600"><span>{P.subtotal}</span><span className="tabular-nums">{money(inv.subtotalMinor)}</span></p>
        {inv.taxes.length === 0 ? (
          <p className="flex justify-between text-zinc-600"><span>{P.vat}</span><span className="tabular-nums">{money(0)}</span></p>
        ) : (
          inv.taxes.map((t) => (
            <p key={t.bp} className="flex justify-between text-zinc-600"><span>{P.vat} {formatPercent(t.bp)}</span><span className="tabular-nums">{money(t.minor)}</span></p>
          ))
        )}
        <p className="flex justify-between border-t border-zinc-300 pt-2 font-display text-xl font-semibold"><span>{k.totalLabel}</span><span className="tabular-nums">{money(inv.totalMinor)}</span></p>
      </div>

      {draft.notes.trim() ? (
        <div className="mt-6 rounded-xl bg-zinc-100 p-4 break-inside-avoid print:border print:border-zinc-300 print:bg-transparent">
          <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-500 uppercase">{k.notesHeading}</p>
          <p className="mt-1 whitespace-pre-line break-words">{draft.notes.trim()}</p>
        </div>
      ) : null}

      {draft.badge ? (
        <p className="mt-8 border-t border-zinc-200 pt-3 text-center text-[11px] text-zinc-400">
          {k.badge}{siteHost ? ` · ${siteHost}` : ""}
        </p>
      ) : null}
    </article>
  );
}
