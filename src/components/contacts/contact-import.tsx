"use client";

import { T } from "@/components/i18n/lang-provider";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { ActionForm, InlineFormMessage, SubmitButton } from "@/components/ui/action-form";
import { parseCsv, rowsToContacts } from "@/lib/csv";
import { importContacts } from "@/modules/contacts/actions";

/** Paste or pick a CSV file; check the preview; import. The file is read on the phone itself. */
export function ContactImport({ orgId }: { orgId: string }) {
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const { contacts } = useMemo(() => rowsToContacts(parseCsv(text)), [text]);
  const usable = contacts.filter((c) => c.name);

  async function pick(file: File | undefined) {
    if (!file) return;
    if (file.size > 2_000_000) {
      setFileName("That file is over 2 MB. Split it into smaller files.");
      return;
    }
    setFileName(file.name);
    setText(await file.text());
  }

  return (
    <div className="space-y-4">
      <label className="flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line px-4 text-sm font-medium hover:border-ink/40">
        <Icon name="download" className="h-5 w-5" /> {fileName ?? "Choose a CSV file"}
        <input type="file" accept=".csv,text/csv,text/plain" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      <label className="block">
        <span className="text-[13px] font-medium"><T>Or paste the list</T></span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          placeholder={"Name, Email, Phone\nAnna de Vries, anna@example.com, 06 1234 5678"}
          className="mt-1.5 block w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 font-mono text-sm focus:border-brand-500 focus:outline-none"
        />
        <span className="mt-1 block text-xs text-ink-soft"><T>From Excel, Google Sheets or your phone&rsquo;s contacts: save or export as CSV. Columns for name, email and phone are found by their titles.</T></span>
      </label>

      {contacts.length ? (
        <div className="space-y-3">
          <p className="text-sm">
            <strong>{usable.length}</strong> customer{usable.length === 1 ? "" : "s"} found
            {contacts.length > usable.length ? <span className="text-ink-soft"> · {contacts.length - usable.length} without a name will be skipped</span> : null}
          </p>
          <div className="overflow-x-auto rounded-2xl border border-line">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted text-xs text-ink-soft">
                <tr><th className="px-3 py-2 font-medium"><T>Name</T></th><th className="px-3 py-2 font-medium"><T>Email</T></th><th className="px-3 py-2 font-medium"><T>Phone</T></th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {contacts.slice(0, 8).map((c, i) => (
                  <tr key={i} className={c.name ? "" : "text-ink-faint line-through"}>
                    <td className="px-3 py-2 whitespace-nowrap">{c.name || "—"}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{c.email || "—"}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{c.phone || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {contacts.length > 8 ? <p className="text-xs text-ink-soft">and {contacts.length - 8} more…</p> : null}
          <ActionForm action={importContacts} hideSuccess={false} className="space-y-2">
            <input type="hidden" name="organizationId" value={orgId} />
            <input type="hidden" name="rows" value={JSON.stringify(usable.slice(0, 1000))} />
            <SubmitButton pendingLabel="Importing…">
              Import {Math.min(usable.length, 1000)} customer{usable.length === 1 ? "" : "s"}
            </SubmitButton>
            {usable.length > 1000 ? <p className="text-xs text-ink-soft">Up to 1000 at a time; import the rest after.</p> : null}
            <InlineFormMessage />
          </ActionForm>
        </div>
      ) : null}
    </div>
  );
}
