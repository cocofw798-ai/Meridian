import { TopBar } from "@/components/top-bar";

export default function FounderLayout({ children }: LayoutProps<"/founder">) {
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-4xl px-4 pt-6 pb-16 md:pt-10">{children}</main>
    </>
  );
}
