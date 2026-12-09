import type { Metadata } from "next";
import { Suspense } from "react";
import { BusinessMark } from "@/components/documents/public-shell";
import { PublicInquiryForm } from "@/components/inquiry/inquiry-form";
import { getPublicLogo } from "@/modules/organizations/queries";
import { Logo } from "@/components/logo";
import { Skeleton } from "@/components/ui/skeleton";
import { getPublicForm } from "@/modules/inquiry-forms/queries";

export const metadata: Metadata = {
  title: "Get in touch",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

async function FormCard({ params }: { params: PageProps<"/f/[key]">["params"] }) {
  const { key } = await params;
  const [form, logo] = await Promise.all([getPublicForm(key), getPublicLogo(key)]);

  if (!form) {
    return (
      <div className="py-6 text-center">
        <p className="text-lg font-semibold">This form isn&apos;t available</p>
        <p className="mt-1 text-sm text-ink-soft">The link may be old, or the business has turned the form off.</p>
      </div>
    );
  }

  return (
    <>
      {logo ? (
        <div className="mb-4">
          <BusinessMark name={form.organizationName} logo={logo} />
        </div>
      ) : null}
      <h1 className="text-2xl font-semibold tracking-tight">Contact {form.organizationName}</h1>
      <p className="mt-1 mb-6 text-sm text-ink-soft">Send a message and they&apos;ll get back to you.</p>
      <PublicInquiryForm publicKey={key} />
    </>
  );
}

export default function PublicFormPage({ params }: PageProps<"/f/[key]">) {
  return (
    <div className="min-h-dvh">
      <main className="px-4 pt-8 pb-10 sm:pt-16">
        <div className="mx-auto w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-raised sm:p-8">
          <Suspense
            fallback={
              <div className="space-y-3">
                <Skeleton className="h-8 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-48 w-full" />
              </div>
            }
          >
            <FormCard params={params} />
          </Suspense>
        </div>
        <p className="mt-6 flex items-center justify-center gap-2 text-xs text-ink-faint">
          Powered by <Logo className="text-xs" />
        </p>
      </main>
    </div>
  );
}
