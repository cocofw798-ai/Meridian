import { Suspense } from "react";
import { CommunityTabs, CommunityTabsView } from "@/components/community/live";
import { TopBar } from "@/components/top-bar";

export default function CommunityLayout({ children }: LayoutProps<"/community">) {
  return (
    <>
      <TopBar />
      <div className="mx-auto max-w-5xl px-4 pt-5 md:pt-8">
        <Suspense fallback={<CommunityTabsView pathname="" />}>
          <CommunityTabs />
        </Suspense>
      </div>
      <main className="mx-auto max-w-5xl px-4 pt-5 pb-16 md:pt-7">{children}</main>
    </>
  );
}
