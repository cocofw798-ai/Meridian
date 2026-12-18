import { T } from "@/components/i18n/lang-provider";
import { LogoUploader } from "@/components/org/logo-uploader";
import { LanguagePicker } from "@/components/i18n/language-picker";
import { ThemePicker } from "@/components/theme-picker";
import { FeedbackButton } from "@/components/feedback-button";
import { TwoStepCard } from "@/components/two-step-card";
import { NotificationsCard } from "@/components/notifications-card";
import { getPushPublicKey } from "@/modules/notifications/push";
import { OrganizationFields } from "@/components/org/organization-fields";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { ActionForm, CheckboxField, InlineFormMessage, SubmitButton, TextAreaField, TextField } from "@/components/ui/action-form";
import { formatMoney, formatPercent } from "@/lib/money";
import { addCatalogItem, deleteCatalogItem } from "@/modules/catalog/actions";
import { listCatalog } from "@/modules/catalog/queries";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { updateProfile } from "@/modules/auth/actions";
import { updateBranding, updateBusinessDetails, updateDocumentDefaults, updateOrganization, updatePaymentSettings } from "@/modules/organizations/actions";
import { getBranding, getBusinessDetails, getDocumentDefaults, getOrganizationContext, getPaymentSettings } from "@/modules/organizations/queries";
import { BrandColorField } from "@/components/org/brand-color-field";
import { PlanBadge, UpgradeNote } from "@/components/billing/upgrade-note";
import { getPlan, isPaid } from "@/lib/plans";
import { getPlanInfo } from "@/modules/billing/queries";
import { setAutoReminders } from "@/modules/sending/actions";
import { sendingStatus } from "@/modules/sending/providers";
import { getAutoReminders } from "@/modules/sending/queries";

export default async function SettingsPage({ params }: PageProps<"/o/[orgId]/settings">) {
  const { orgId } = await params;
  const { organization, role, userId } = await getOrganizationContext(orgId);
  const editable = can.editSettings(role);

  const canPrice = can.writeQuotes(role);
  const [payment, catalog, business, defaults, branding, plan] = await Promise.all([
    getPaymentSettings(orgId),
    listCatalog(orgId),
    getBusinessDetails(orgId),
    getDocumentDefaults(orgId),
    getBranding(orgId),
    getPlanInfo(orgId),
  ]);
  const pushKey = await getPushPublicKey();
  const channels = sendingStatus();
  const reminders = editable && (channels.email || channels.sms) ? await getAutoReminders(orgId) : null;
  const paid = isPaid(plan.plan);
  const cur = organization.currencyCode;
  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const twoStepOn = Boolean(factors?.totp?.length);
  const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle();

  return (
    <>
      <PageHeader title="Settings" />
      <SettingsNav />
      <div className="max-w-2xl space-y-10">
        <section id="s-business" className="scroll-mt-24 space-y-4">
          <SectionTitle title="Business" description="What customers see on your quotes and invoices." />
        <Card id="logo">
          <CardHeader title="Logo" description="Shown at the top of your quotes, invoices and inquiry form. A square or wide image works best." />
          <CardBody>
            <LogoUploader orgId={orgId} businessName={organization.name} current={defaults.logo} editable={editable} />
          </CardBody>
        </Card>

        <Card id="business">
          <CardHeader
            title="Business details"
            description={editable ? "Shown on your quotes and invoices. Most European invoices need your address and VAT or company number." : "Only owners can change business details."}
          />
          <CardBody>
            <ActionForm action={updateBusinessDetails}>
              <input type="hidden" name="organizationId" value={orgId} />
              <TextAreaField name="businessAddress" label="Business address" placeholder={"Main Street 1\n1011 AB Amsterdam"} defaultValue={business.address} rows={2} maxLength={500} disabled={!editable} />
              <TextField name="taxId" label="VAT or company number" hint="Optional" defaultValue={business.taxId} maxLength={50} disabled={!editable} autoComplete="off" />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField name="contactPhone" label="Phone" type="tel" inputMode="tel" defaultValue={business.phone} maxLength={50} disabled={!editable} autoComplete="tel" />
                <TextField name="contactEmail" label="Email" type="email" inputMode="email" defaultValue={business.email} maxLength={254} disabled={!editable} autoComplete="email" />
              </div>
              {editable ? <SubmitButton><T>Save business details</T></SubmitButton> : null}
            </ActionForm>
          </CardBody>
        </Card>

        <Card id="defaults">
          <CardHeader
            title="New quotes and invoices"
            description={editable ? "Filled in for you every time, so you never type the same thing twice. You can still change them per quote." : "Only owners can change these."}
          />
          <CardBody>
            <ActionForm action={updateDocumentDefaults}>
              <input type="hidden" name="organizationId" value={orgId} />
              <TextField
                name="quoteValidDays"
                label="Quotes are valid for (days)"
                hint="Sets the “valid until” date on new quotes. 30 days if empty."
                inputMode="numeric"
                placeholder="30"
                defaultValue={defaults.quoteValidDays === null ? "" : String(defaults.quoteValidDays)}
                maxLength={3}
                disabled={!editable}
                autoComplete="off"
              />
              <TextAreaField
                name="quoteDefaultNotes"
                label="Standard note on quotes"
                placeholder={"Price includes materials and cleaning up.\nWe can start within two weeks of your yes."}
                defaultValue={defaults.quoteNotes}
                rows={3}
                maxLength={2000}
                disabled={!editable}
              />
              <TextAreaField
                name="invoiceDefaultNotes"
                label="Standard note on invoices"
                placeholder="Thank you for your business!"
                defaultValue={defaults.invoiceNotes}
                rows={2}
                maxLength={2000}
                disabled={!editable}
              />
              {editable ? <SubmitButton><T>Save</T></SubmitButton> : null}
            </ActionForm>
          </CardBody>
        </Card>

        <Card id="price-list">
          <CardHeader
            title="Price list"
            description="Things you charge for often. Add them to a quote or invoice in one tap."
          />
          {catalog.length > 0 ? (
            <ul className="divide-y divide-line/70 border-t border-line/70">
              {catalog.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{c.name}</p>
                    <p className="text-sm text-ink-soft tabular-nums">
                      {formatMoney(c.unitPriceMinor, cur)}
                      {c.taxRateBp ? ` · ${formatPercent(c.taxRateBp)} tax` : ""}
                    </p>
                  </div>
                  {canPrice ? (
                    <ActionForm action={deleteCatalogItem} hideSuccess className="space-y-0">
                      <input type="hidden" name="organizationId" value={orgId} />
                      <input type="hidden" name="itemId" value={c.id} />
                      <SubmitButton variant="ghost" size="sm" className="text-ink-soft" pendingLabel="…">
                        <Icon name="trash" className="h-4 w-4" /><span className="sr-only">Remove {c.name}</span>
                      </SubmitButton>
                      <InlineFormMessage />
                    </ActionForm>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          {canPrice ? (
            <CardBody className="border-t border-line/70">
              <ActionForm action={addCatalogItem} hideSuccess>
                <input type="hidden" name="organizationId" value={orgId} />
                <TextField name="name" label="Item or service" placeholder="Call-out fee, labour per hour…" required maxLength={200} autoComplete="off" />
                <div className="grid grid-cols-2 gap-2.5">
                  <TextField name="unitPrice" label={`Price (${cur})`} inputMode="decimal" placeholder="0.00" required maxLength={30} autoComplete="off" />
                  <TextField name="taxRate" label="Tax %" inputMode="decimal" placeholder="0" maxLength={10} autoComplete="off" />
                </div>
                <SubmitButton variant="secondary" pendingLabel="Adding…"><T>Add to price list</T></SubmitButton>
              </ActionForm>
            </CardBody>
          ) : null}
        </Card>
        </section>
        <section id="s-look" className="scroll-mt-24 space-y-4">
          <SectionTitle title="Look" description="Your colour, and how the app looks for you." />
        {branding.available ? (
          <Card id="brand">
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  Brand <PlanBadge plan="pro" />
                </span>
              }
              description="Your colour on quotes and invoices, and a Pay online button on invoices."
            />
            <CardBody className="space-y-4">
              {!paid ? (
                <UpgradeNote orgId={orgId} plan="pro" title="Make documents look like yours">
                  <T>Pro adds your colour, removes the &ldquo;Sent with Meridian&rdquo; line and puts a Pay online button on invoices.</T>
                </UpgradeNote>
              ) : null}
              <ActionForm action={updateBranding}>
                <input type="hidden" name="organizationId" value={orgId} />
                <BrandColorField defaultValue={branding.brandColor} disabled={!editable || !paid} />
                <TextField
                  name="paymentLink"
                  label="Pay-online link"
                  type="url"
                  inputMode="url"
                  placeholder="https://buy.stripe.com/…"
                  hint="A payment link from Stripe, PayPal, Revolut, Wise or your bank. Customers get a Pay online button on invoices."
                  defaultValue={branding.paymentLink ?? ""}
                  maxLength={500}
                  disabled={!editable || !paid}
                />
                {editable && paid ? <SubmitButton><T>Save brand</T></SubmitButton> : null}
              </ActionForm>
            </CardBody>
          </Card>
        ) : null}

        <Card>
          <CardHeader title="Appearance" description="Dark mode is easier on the eyes at night. Saved on this phone or computer." />
          <CardBody>
            <ThemePicker />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Language" description="The language of the app on this phone or computer. Customers always see quotes and invoices in their own language." />
          <CardBody>
            <LanguagePicker />
          </CardBody>
        </Card>
        </section>
        <section id="s-payments" className="scroll-mt-24 space-y-4">
          <SectionTitle title="Payments" description="How customers pay you, reminders and your plan." />
        <Card id="payments">
          <CardHeader
            title="Payments"
            description={editable ? "Shown on every invoice so customers know how to pay you." : "Only owners can change payment details."}
          />
          <CardBody>
            <ActionForm action={updatePaymentSettings}>
              <input type="hidden" name="organizationId" value={orgId} />
              <TextAreaField
                name="paymentDetails"
                label="Payment details"
                placeholder={"Bank transfer to:\nAcme Renovations\nIBAN NL00 BANK 0123 4567 89"}
                hint="With an IBAN in here, invoices in euros get a QR code customers can scan to pay."
                defaultValue={payment.details}
                rows={4}
                maxLength={1000}
                disabled={!editable}
              />
              <TextField
                name="paymentTermsDays"
                label="Payment terms (days)"
                hint="Invoices are due this many days after you send them."
                inputMode="numeric"
                defaultValue={String(payment.termsDays)}
                maxLength={3}
                disabled={!editable}
              />
              {editable ? <SubmitButton><T>Save payment details</T></SubmitButton> : null}
            </ActionForm>
          </CardBody>
        </Card>

        {reminders ? (
          <Card>
            <CardHeader
              title="Automatic reminders"
              description="Meridian reminds your customers for you, once a day: about overdue invoices (up to 3 times, a week apart), quotes with no answer after 3 days (once), and bookings the day before."
            />
            <CardBody>
              <ActionForm action={setAutoReminders} className="space-y-3">
                <input type="hidden" name="organizationId" value={orgId} />
                {channels.email ? (
                  <CheckboxField name="remindByEmail" label="Send reminders by email" hint="To the customer's email address. Replies come to you." defaultChecked={reminders.byEmail} />
                ) : null}
                {channels.sms ? (
                  <CheckboxField name="remindBySms" label="Send reminders by text message" hint="To the customer's phone number, when you have one." defaultChecked={reminders.bySms} />
                ) : null}
                <SubmitButton><T>Save reminders</T></SubmitButton>
              </ActionForm>
            </CardBody>
          </Card>
        ) : null}

        <Link href={`/o/${orgId}/billing`} className="lift flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink text-surface"><Icon name="sparkles" /></span>
          <span className="flex-1">
            <span className="block font-medium">Plan: {getPlan(plan.plan).name}</span>
            <span className="block text-sm text-ink-soft">
              {paid ? "Manage your plan and billing" : plan.documentLimit !== null ? `${plan.quotesThisMonth} of ${plan.documentLimit} quotes used this month` : "See what Pro and Team add"}
            </span>
          </span>
          <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
        </Link>
        </section>
        <section id="s-team" className="scroll-mt-24 space-y-4">
          <SectionTitle title="You and your team" description="Your login, your name and who else works with you." />
        <Card>
          <CardHeader
            title="Organization"
            description={editable ? undefined : "Only owners can change these settings."}
          />
          <CardBody>
            <ActionForm action={updateOrganization}>
              <input type="hidden" name="organizationId" value={orgId} />
              <OrganizationFields defaults={organization} disabled={!editable} />
              {editable ? <SubmitButton><T>Save organization</T></SubmitButton> : null}
            </ActionForm>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Your profile" description="Shown to people in your organizations." />
          <CardBody>
            <ActionForm action={updateProfile}>
              <TextField name="displayName" label="Your name" defaultValue={profile?.display_name} required maxLength={100} autoComplete="name" />
              <SubmitButton><T>Save profile</T></SubmitButton>
            </ActionForm>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="2-step login"
            description="After your password, Meridian also asks for a code from an app on your phone. Someone who learns your password still can't get in."
          />
          <CardBody>
            <TwoStepCard enabled={twoStepOn} />
          </CardBody>
        </Card>

        {pushKey ? (
          <Card>
            <CardHeader
              title="Phone notifications"
              description="A ping when a customer sends an inquiry, books a time, answers a quote or asks a question. Switch it on on each phone or computer."
            />
            <CardBody>
              <NotificationsCard publicKey={pushKey} />
            </CardBody>
          </Card>
        ) : null}

        <Link href={`/o/${orgId}/members`} className="lift flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name="team" /></span>
          <span className="flex-1">
            <span className="block font-medium"><T>Team</T></span>
            <span className="block text-sm text-ink-soft"><T>Invite people and manage roles</T></span>
          </span>
          <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
        </Link>

        <Link href={`/o/${orgId}/invite`} className="lift flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name="share" /></span>
          <span className="flex-1">
            <span className="block font-medium"><T>Invite a business</T></span>
            <span className="block text-sm text-ink-soft"><T>Share your link and see who joined</T></span>
          </span>
          <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
        </Link>

        {can.viewActivity(role) ? (
          <Link href={`/o/${orgId}/activity`} className="lift flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-muted text-ink-soft"><Icon name="list" /></span>
            <span className="flex-1">
              <span className="block font-medium"><T>Activity</T></span>
              <span className="block text-sm text-ink-soft"><T>Who did what, and when</T></span>
            </span>
            <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
          </Link>
        ) : null}
        </section>
        <section id="s-more" className="scroll-mt-24 space-y-4">
          <SectionTitle title="More" description="Other parts of Meridian." />
          <div className="grid gap-3 sm:grid-cols-2">
        <Link href={`/o/${orgId}/jobs`} className="lift flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name="briefcase" /></span>
          <span className="flex-1">
            <span className="block font-medium"><T>Jobs</T></span>
            <span className="block text-sm text-ink-soft"><T>Plan the work, checklists, photos and hours</T></span>
          </span>
          <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
        </Link>

        <Link href={`/o/${orgId}/schedule`} className="lift flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name="calendar" /></span>
          <span className="flex-1">
            <span className="block font-medium"><T>Schedule</T></span>
            <span className="block text-sm text-ink-soft"><T>Jobs and bookings, day by day</T></span>
          </span>
          <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
        </Link>

        <Link href={`/o/${orgId}/website`} className="lift flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name="globe" /></span>
          <span className="flex-1">
            <span className="block font-medium"><T>Your page</T></span>
            <span className="block text-sm text-ink-soft"><T>A free web page, online booking and reviews</T></span>
          </span>
          <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
        </Link>

        <Link href={`/o/${orgId}/bookings`} className="lift flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name="clock" /></span>
          <span className="flex-1">
            <span className="block font-medium"><T>Bookings</T></span>
            <span className="block text-sm text-ink-soft"><T>Times customers booked on your page</T></span>
          </span>
          <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
        </Link>

        <Link href={`/o/${orgId}/expenses`} className="lift flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name="card" /></span>
          <span className="flex-1">
            <span className="block font-medium"><T>Expenses</T></span>
            <span className="block text-sm text-ink-soft"><T>What you spend, with receipt photos</T></span>
          </span>
          <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
        </Link>

        <Link href={`/o/${orgId}/insights`} className="lift flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name="chart" /></span>
          <span className="flex-1">
            <span className="block font-medium"><T>Insights</T></span>
            <span className="block text-sm text-ink-soft"><T>Money in, win rate and your best customers</T></span>
          </span>
          <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
        </Link>

        <Link href={`/o/${orgId}/tax`} className="lift flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name="note" /></span>
          <span className="flex-1">
            <span className="block font-medium"><T>Tax summary</T></span>
            <span className="block text-sm text-ink-soft"><T>VAT and results per quarter</T></span>
          </span>
          <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
        </Link>

        <Link href="/markets" className="lift flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand-50 to-plum-50 text-brand-700 ring-1 ring-ink/5"><Icon name="trendingUp" /></span>
          <span className="flex-1">
            <span className="block font-medium"><T>Markets</T></span>
            <span className="block text-sm text-ink-soft"><T>Your watchlist of real share prices</T></span>
          </span>
          <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
        </Link>
          </div>
        <FeedbackButton organizationId={orgId} variant="card" />
        </section>
      </div>
    </>
  );
}

function SectionTitle({ title, description }: { title: string; description: string }) {
  return (
    <div className="px-1">
      <h2 className="font-display text-xl tracking-tight"><T>{title}</T></h2>
      <p className="mt-0.5 text-sm text-ink-soft"><T>{description}</T></p>
    </div>
  );
}

const SECTIONS = [
  { id: "s-business", label: "Business", icon: "building" },
  { id: "s-look", label: "Look", icon: "sparkles" },
  { id: "s-payments", label: "Payments", icon: "card" },
  { id: "s-team", label: "You and your team", icon: "team" },
  { id: "s-more", label: "More", icon: "menu" },
] as const;

/** Jump links to each section, stuck under the top bar while scrolling. */
function SettingsNav() {
  return (
    <nav aria-label="Settings sections" className="sticky top-14 z-20 -mx-4 mb-6 overflow-x-auto bg-canvas/80 px-4 py-2 backdrop-blur [scrollbar-width:none] md:top-2 md:mx-0 md:max-w-2xl md:rounded-full md:px-1.5">
      <ul className="flex w-max gap-1.5">
        {SECTIONS.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-surface px-3.5 text-sm font-medium whitespace-nowrap text-ink-soft shadow-soft-sm ring-1 ring-line transition-colors hover:text-ink"
            >
              <Icon name={s.icon} className="h-4 w-4" /> <T>{s.label}</T>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
