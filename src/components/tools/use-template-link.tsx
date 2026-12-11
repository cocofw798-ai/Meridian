"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { KINDS } from "@/modules/tools/doc-kinds";
import { localDates, parseDraft, type InvoiceDraft } from "@/modules/tools/invoice-draft";

/**
 * "Use this template" on a translated template page: puts the example (in
 * that language, with today's dates) into the invoice maker, keeping the
 * business details someone filled in before, then opens the maker.
 */
export function UseTemplateLink({ draft, className, children }: { draft: InvoiceDraft; className: string; children: ReactNode }) {
  const key = KINDS.invoice.storageKey;
  function load() {
    try {
      const { today, due } = localDates(KINDS.invoice.secondDateDays);
      const saved = parseDraft(localStorage.getItem(key));
      const next: InvoiceDraft = { ...draft, issueDate: today, dueDate: due, from: saved?.from.name.trim() ? saved.from : draft.from };
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Storage blocked: the maker opens with what it has.
    }
  }
  return (
    <Link href="/tools/invoice-maker" onClick={load} className={className}>
      {children}
    </Link>
  );
}
