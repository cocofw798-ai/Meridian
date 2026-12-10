import { Suspense } from "react";
import { CommunityTabs, CommunityTabsView } from "@/components/community/live";
import { CommunityLogo } from "@/components/logo";
import { TopBar } from "@/components/top-bar";

export default function CommunityLayout({ children }: LayoutProps<"/community">) {
  return (
    <>
      <TopBar />
      <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 pt-5 md:pt-8">
        <CommunityLogo className="hidden shrink-0 md:inline-flex" />
        <span aria-hidden className="hidden h-6 w-px bg-line md:block" />
        <Suspense fallback={<CommunityTabsView pathname="" />}>
          <CommunityTabs />
        </Suspense>
      </div>
      <main className="mx-auto max-w-5xl px-4 pt-5 pb-16 md:pt-7">{children}</main>
    </>
  );
}
