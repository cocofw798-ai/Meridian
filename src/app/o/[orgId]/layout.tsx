import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { AppRuntime } from "@/components/app-runtime";
import { FeedbackButton } from "@/components/feedback-button";
import { LangProvider } from "@/components/i18n/lang-provider";
import { BottomNav, NavDrawer, SideNav, SideRail, TopStrip } from "@/components/org/org-nav";
import { CommandPalette } from "@/components/org/command-palette";
import { SignOutButton, UnreadCount } from "@/components/top-bar";
import { PageSkeleton } from "@/components/ui/skeleton";
import { appDictionary, getAppLocale, getAppT } from "@/lib/i18n/app";
import { can, ROLE_LABELS } from "@/lib/permissions";
import { countNewLeads } from "@/modules/leads/queries";
import { countOpenBookings } from "@/modules/business-page/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";

type Params = LayoutProps<"/o/[orgId]">["params"];

async function OrgSwitcher({ params, variant }: { params: Params; variant: "side" | "top" }) {
  const { orgId } = await params;
  const [{ organization, role }, t] = await Promise.all([getOrganizationContext(orgId), getAppT()]);
  if (variant === "top") {
    return (
      <Link href="/organizations" className="flex min-h-11 min-w-0 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-ink hover:bg-muted" title={t("Switch organization")}>
        <span className="truncate">{organization.name}</span>
        <Icon name="chevronsUpDown" className="h-4 w-4 text-ink-faint" />
      </Link>
    );
  }
  return (
    <Link href="/organizations" title={t("Switch organization")} className="gloss-row flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[linear-gradient(160deg,#a5b4fc,#6366f1_60%,#4338ca)] text-sm font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/.4)]">
        {organization.name.trim().charAt(0).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ink">{organization.name}</span>
        <span className="block text-xs text-ink-soft">{t(ROLE_LABELS[role])}</span>
      </span>
      <Icon name="chevronsUpDown" className="h-4 w-4 text-ink-faint" />
    </Link>
  );
}

async function SettingsLink({ params }: { params: Params }) {
  const [{ orgId }, t] = await Promise.all([params, getAppT()]);
  return (
    <Link href={`/o/${orgId}/settings`} aria-label={t("Settings")} className="grid h-11 w-11 place-items-center rounded-xl text-ink-soft hover:bg-muted hover:text-ink">
      <Icon name="settings" className="h-5 w-5" />
    </Link>
  );
}

async function SidebarFeedback({ params }: { params: Params }) {
  const { orgId } = await params;
  return <FeedbackButton organizationId={orgId} />;
}

async function SidebarSearch({ params }: { params: Params }) {
  const [{ orgId }, t] = await Promise.all([params, getAppT()]);
  const { role } = await getOrganizationContext(orgId);
  return (
    <>
      <form action={`/o/${orgId}/search`} role="search" className="relative mt-3">
        <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-faint" />
        <input
          id="sidebar-search"
          data-open-search
          type="search"
          name="q"
          autoComplete="off"
          maxLength={100}
          placeholder={t("Search")}
          aria-label={t("Search customers, inquiries, quotes and invoices")}
          className="peer block min-h-10 w-full rounded-xl border border-[var(--gloss-edge)] bg-[var(--gloss-row)] pr-9 pl-9 text-sm text-ink placeholder:text-ink-faint transition-[border-color,box-shadow] focus:border-brand-500 focus:shadow-[0_0_0_4px_rgb(99_102_241/0.2)] focus:outline-none"
        />
        <kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border border-line px-1.5 font-mono text-[11px] text-ink-faint peer-focus:hidden">
          /
        </kbd>
      </form>
      <CommandPalette orgId={orgId} canWrite={can.writeQuotes(role)} />
    </>
  );
}

async function SearchLink({ params }: { params: Params }) {
  const [{ orgId }, t] = await Promise.all([params, getAppT()]);
  return (
    <Link href={`/o/${orgId}/search`} data-open-search aria-label={t("Search")} className="grid h-11 w-11 place-items-center rounded-xl text-ink-soft hover:bg-muted hover:text-ink">
      <Icon name="search" className="h-5 w-5" />
    </Link>
  );
}

async function Navigation({ params, variant }: { params: Params; variant: "side" | "bottom" | "drawer" }) {
  const { orgId } = await params;
  // notFound() for anyone who is not a member of this organization.
  await getOrganizationContext(orgId);
  const [leads, bookings] = await Promise.all([countNewLeads(orgId), countOpenBookings(orgId)]);
  const badges = { leads, bookings };
  if (variant === "drawer") return <NavDrawer orgId={orgId} badges={badges} />;
  return variant === "side" ? <SideNav orgId={orgId} badges={badges} /> : <BottomNav orgId={orgId} badges={badges} />;
}

async function Strip({ params }: { params: Params }) {
  const { orgId } = await params;
  const { organization } = await getOrganizationContext(orgId);
  return <TopStrip orgId={orgId} orgName={organization.name} />;
}

async function Rail({ params }: { params: Params }) {
  const { orgId } = await params;
  return <SideRail orgId={orgId} />;
}

/** The app in the language picked in Settings. */
async function AppLang({ children }: { children: ReactNode }) {
  const locale = await getAppLocale();
  return (
    <div data-app lang={locale} className="min-h-dvh">
      <LangProvider locale={locale} dict={appDictionary(locale)}>
        {children}
      </LangProvider>
    </div>
  );
}

export default function OrganizationLayout(props: LayoutProps<"/o/[orgId]">) {
  return (
    <Suspense fallback={<div data-app className="min-h-dvh" />}>
      <AppLang>
        <Frame {...props} />
      </AppLang>
    </Suspense>
  );
}

async function Frame({ children, params }: LayoutProps<"/o/[orgId]">) {
  const t = await getAppT();
  return (
    <>
      <Suspense fallback={null}>
        <AppRuntime />
      </Suspense>
      <div aria-hidden className="app-backdrop"><i /><i /></div>
      {/* Desktop sidebar: a lit pane of glass with a white rail down its edge */}
      <aside className="gloss-side fixed top-3 bottom-3 left-3 z-30 hidden w-[18.5rem] overflow-y-auto rounded-[28px] [--rail-h:calc(100dvh-3rem-2px)] md:block">
        <div className="flex min-h-full">
          <div className="flex min-w-0 flex-1 flex-col py-4 pr-3 pl-3">
            <Link href="/organizations" className="mb-5 px-2">
              <Logo />
            </Link>
            <Suspense fallback={<div className="h-[58px] rounded-xl bg-muted" />}>
              <OrgSwitcher params={params} variant="side" />
            </Suspense>
            <Suspense fallback={<div className="mt-3 h-10 rounded-xl border border-line bg-surface" />}>
              <SidebarSearch params={params} />
            </Suspense>
            <div className="mt-4 flex-1">
              <Suspense>
                <Navigation params={params} variant="side" />
              </Suspense>
            </div>
            <div className="mt-4 space-y-1.5 border-t border-[var(--gloss-edge)] pt-3">
              <Link href="/community" className="gloss-row group flex min-h-[38px] items-center gap-3 rounded-xl px-3 text-sm font-medium text-ink-soft transition-colors hover:text-ink">
                <Icon name="community" className="h-[18px] w-[18px] text-ink-faint group-hover:text-ink-soft" />
                {t("Community")}
              </Link>
              <Link href="/messages" className="gloss-row group flex min-h-[38px] items-center gap-3 rounded-xl px-3 text-sm font-medium text-ink-soft transition-colors hover:text-ink">
                <Icon name="message" className="h-[18px] w-[18px] text-ink-faint group-hover:text-ink-soft" />
                <span className="flex-1">{t("Messages")}</span>
                <Suspense>
                  <UnreadCount />
                </Suspense>
              </Link>
              <Suspense>
                <SidebarFeedback params={params} />
              </Suspense>
              <SignOutButton />
            </div>
          </div>
          <Suspense fallback={<div className="my-3 mr-3 h-[var(--rail-h)] w-11 shrink-0 rounded-[22px] bg-[var(--rail)]" />}>
            <Rail params={params} />
          </Suspense>
        </div>
      </aside>

      {/* Phone top bar */}
      <header className="gloss-top sticky top-0 z-30 backdrop-blur-xl md:hidden">
        <div className="flex h-14 items-center gap-1 px-2">
          <Suspense fallback={<span className="h-11 w-11 shrink-0" />}>
            <Navigation params={params} variant="drawer" />
          </Suspense>
          <Suspense>
            <OrgSwitcher params={params} variant="top" />
          </Suspense>
          <div className="ml-auto flex items-center">
            <Link href="/messages" aria-label={t("Messages")} className="relative grid h-11 w-11 place-items-center rounded-xl text-ink-soft hover:bg-muted hover:text-ink">
              <Icon name="message" className="h-5 w-5" />
              <Suspense>
                <UnreadCount />
              </Suspense>
            </Link>
            <Suspense>
              <SearchLink params={params} />
              <SettingsLink params={params} />
            </Suspense>
            <SignOutButton compact />
          </div>
        </div>
      </header>

      <main className="px-4 pt-6 pb-32 md:ml-[19.75rem] md:px-10 md:pt-6 md:pb-12">
        <div className="mx-auto max-w-4xl">
          <Suspense fallback={<div className="mb-6 hidden h-9 md:block" />}>
            <Strip params={params} />
          </Suspense>
          <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
        </div>
      </main>

      <Suspense>
        <Navigation params={params} variant="bottom" />
      </Suspense>
    </>
  );
}
