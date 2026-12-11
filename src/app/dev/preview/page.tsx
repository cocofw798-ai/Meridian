import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { HubView } from "@/components/hub/hub-view";
import { DEMO_ORG as ORG, demoHubData as data } from "@/lib/demo/hub-data";
import type { DayPart } from "@/components/hub/day-part";
import { DemoShell } from "@/components/demo/demo-shell";
import { LangProvider } from "@/components/i18n/lang-provider";
import { appDictionary } from "@/lib/i18n/app";
import { isAppLocale } from "@/lib/i18n/app-locale";

/** Local design preview of the home hub. Never available in production. */
async function Preview({ searchParams }: { searchParams: PageProps<"/dev/preview">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const part = (["morning", "afternoon", "evening"].includes(String(sp.part)) ? sp.part : "morning") as DayPart;
  const d = data(part, sp.state === "empty" || sp.state === "new");
  const lang = isAppLocale(sp.lang) ? sp.lang : "en";
  return (
    <LangProvider locale={lang} dict={appDictionary(lang)}>
      <DemoShell orgId={ORG}>
        <HubView data={sp.state === "new" ? { ...d, justBuilt: "Koster Tiling" } : d} />
      </DemoShell>
    </LangProvider>
  );
}

export default function PreviewPage(props: PageProps<"/dev/preview">) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense>
      <Preview searchParams={props.searchParams} />
    </Suspense>
  );
}
