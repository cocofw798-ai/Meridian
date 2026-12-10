import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { HubView } from "@/components/hub/hub-view";
import { DEMO_ORG as ORG, demoHubData as data } from "@/lib/demo/hub-data";
import type { DayPart } from "@/components/hub/day-part";
import { DemoShell } from "@/components/demo/demo-shell";

/** Local design preview of the home hub. Never available in production. */
async function Preview({ searchParams }: { searchParams: PageProps<"/dev/preview">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const part = (["morning", "afternoon", "evening"].includes(String(sp.part)) ? sp.part : "morning") as DayPart;
  const d = data(part, sp.state === "empty" || sp.state === "new");
  return <HubView data={sp.state === "new" ? { ...d, justBuilt: "Koster Tiling" } : d} />;
}

export default function PreviewPage(props: PageProps<"/dev/preview">) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <DemoShell orgId={ORG}>
      <Suspense>
        <Preview searchParams={props.searchParams} />
      </Suspense>
    </DemoShell>
  );
}
