import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { HubView } from "@/components/hub/hub-view";
import { DEMO_ORG as ORG, demoHubData as data } from "@/lib/demo/hub-data";
import type { DayPart } from "@/components/hub/day-part";
import { Logo } from "@/components/logo";
import { BottomNav, SideNav } from "@/components/org/org-nav";

/** Local design preview of the home hub. Never available in production. */
async function Preview({ searchParams }: { searchParams: PageProps<"/dev/preview">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const part = (["morning", "afternoon", "evening"].includes(String(sp.part)) ? sp.part : "morning") as DayPart;
  return <HubView data={data(part, sp.state === "empty")} />;
}

export default function PreviewPage(props: PageProps<"/dev/preview">) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-chrome px-3 py-4 md:flex">
        <div className="mb-5 px-2"><Logo tone="light" /></div>
        <SideNav orgId={ORG} badges={{ leads: 3 }} />
      </aside>
      <header className="sticky top-0 z-30 bg-chrome md:hidden">
        <div className="flex h-14 items-center gap-2 px-3">
          <Logo tone="light" markOnly />
          <span className="text-sm font-medium text-chrome-ink">Koster Tiling</span>
        </div>
      </header>
      <main className="px-4 pt-6 pb-28 md:ml-64 md:px-10 md:pt-10 md:pb-12">
        <div className="mx-auto max-w-4xl">
          <Suspense>
            <Preview searchParams={props.searchParams} />
          </Suspense>
        </div>
      </main>
      <BottomNav orgId={ORG} badges={{ leads: 3 }} />
    </div>
  );
}
