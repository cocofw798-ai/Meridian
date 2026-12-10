import { TopBar } from "@/components/top-bar";

export default function MessagesLayout({ children }: LayoutProps<"/messages">) {
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-3xl px-4 pt-6 pb-16 md:pt-10">{children}</main>
    </>
  );
}
