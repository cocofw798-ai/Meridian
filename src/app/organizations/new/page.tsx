import type { Metadata } from "next";
import { TopBar } from "@/components/top-bar";
import { BusinessBuilder } from "@/components/org/business-builder";
import { OrganizationFields } from "@/components/org/organization-fields";

export const metadata: Metadata = { title: "Build a business" };

export default function NewOrganizationPage() {
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-5xl px-4 py-8 md:py-12">
        <header className="animate-enter">
          <p className="font-mono text-xs tracking-[0.2em] text-ink-soft uppercase">New business</p>
          <h1 className="mt-2 text-[40px] leading-[0.92] uppercase sm:text-6xl">Build it.</h1>
          <p className="mt-3 max-w-xl text-[15px] text-ink-soft">
            Each business gets its own inquiries, quotes, invoices and team. Watch it come together as you type.
          </p>
        </header>
        <div className="mt-8">
          <BusinessBuilder fields={<OrganizationFields />} />
        </div>
      </main>
    </>
  );
}
