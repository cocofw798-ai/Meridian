import { T } from "@/components/i18n/lang-provider";
import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { ActionForm, CheckboxField, InlineFormMessage, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { CopyField } from "@/components/ui/copy-field";
import { PageHeader } from "@/components/ui/page-header";
import { env } from "@/lib/env";
import { can } from "@/lib/permissions";
import { WebsiteButtons } from "@/components/business-page/website-buttons";
import { saveBookingSettings, saveBusinessPage, saveReviewLink } from "@/modules/business-page/actions";
import { DEFAULT_BOOKING, getWebsiteSettings } from "@/modules/business-page/queries";
import { getInquiryForm } from "@/modules/inquiry-forms/queries";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { getReferrals } from "@/modules/referrals/queries";

export const metadata: Metadata = { title: "Your page" };

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240, 480];

function lengthLabel(min: number) {
  if (min < 60) return `${min} minutes`;
  const h = min / 60;
  return h === 1 ? "1 hour" : `${h} hours`;
}

/** A starting address from the business name: "Bakker & Zn." → "bakker-zn". */
function suggestSlug(name: string) {
  const base = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return base.length >= 3 ? base : `${base || "my"}-business`;
}

export default async function WebsitePage({ params }: PageProps<"/o/[orgId]/website">) {
  const { orgId } = await params;
  const { organization, role } = await getOrganizationContext(orgId);
  const owner = can.editSettings(role);
  const [settings, form, referrals] = await Promise.all([getWebsiteSettings(orgId), getInquiryForm(orgId), getReferrals(orgId)]);

  if (!settings.ready) {
    return (
      <>
        <PageHeader title="Your page" description="A free web page for your business, with online booking and reviews." />
        <Alert tone="info"><T>This is almost ready. It switches on after the next database update.</T></Alert>
      </>
    );
  }

  const page = settings.page;
  const booking = settings.booking ?? DEFAULT_BOOKING;
  const url = page ? `${env.siteUrl}/b/${page.slug}` : null;
  const formOn = Boolean(form?.enabled);

  return (
    <>
      <PageHeader
        title="Your page"
        description="A free web page for your business. Share it on social media, in your email signature or on a sign."
        action={
          page ? (
            <ButtonLink href={`/b/${page.slug}`} variant="secondary" size="sm">
              <Icon name="eye" className="h-4 w-4" /> {page.published ? "View page" : "Preview"}
            </ButtonLink>
          ) : undefined
        }
      />
      <div className="max-w-lg space-y-4">
        {page && url ? (
          <Card>
            <CardBody className="space-y-3">
              <div className="flex items-center gap-2">
                {page.published ? <Badge tone="green" dot><T>Live</T></Badge> : <Badge tone="neutral" dot><T>Not published</T></Badge>}
                <span className="text-sm text-ink-soft">{page.published ? "Anyone with the link can see it." : "Only your team can see it."}</span>
              </div>
              {page.published ? <CopyField label="Your page's link" value={url} /> : null}
            </CardBody>
          </Card>
        ) : null}

        <Card id="page">
          <CardHeader title="The page" description="Your logo, name and contact details come from Settings." />
          <CardBody>
            {owner ? (
              <ActionForm action={saveBusinessPage} hideSuccess={false} className="space-y-4">
                <input type="hidden" name="organizationId" value={orgId} />
                <TextField
                  name="slug"
                  label="Address"
                  hint={`${env.siteUrl.replace(/^https?:\/\//, "")}/b/…  Letters, numbers and hyphens.`}
                  defaultValue={page?.slug ?? suggestSlug(organization.name)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={40}
                  required
                />
                <TextField name="headline" label="Headline" hint="One line about what you do." defaultValue={page?.headline} maxLength={120} placeholder="Plumbing and heating, fixed fast" />
                <TextAreaField name="about" label="About you" defaultValue={page?.about} maxLength={2000} rows={5} placeholder="Who you are, how long you've done this, what you're proud of." />
                <TextField name="area" label="Area you work in" defaultValue={page?.area} maxLength={120} placeholder="Utrecht and 30 km around" />
                <CheckboxField name="showPrices" label="Show my price list" hint="Items from Settings, with prices including VAT." defaultChecked={page?.showPrices ?? true} />
                <CheckboxField name="showContact" label="Show my phone, email and address" defaultChecked={page?.showContact ?? true} />
                <CheckboxField name="published" label="Publish the page" hint="Turn off to hide it again at any time." defaultChecked={page?.published ?? false} />
                {page?.inDirectory !== null && page?.inDirectory !== undefined ? (
                  <>
                    <input type="hidden" name="directoryShown" value="1" />
                    <CheckboxField
                      name="inDirectory"
                      label="List it in the Meridian directory"
                      hint="Other Meridian users can find your page under Community, Businesses. Only what your page shows."
                      defaultChecked={page.inDirectory}
                    />
                  </>
                ) : null}
                <SubmitButton pendingLabel="Saving…"><T>Save page</T></SubmitButton>
                <InlineFormMessage />
              </ActionForm>
            ) : (
              <p className="text-sm text-ink-soft">{page ? "Only the owner can change the page." : "The owner can set up a free page for your business here."}</p>
            )}
            <p className="mt-4 flex items-start gap-2 text-sm text-ink-soft">
              <Icon name="message" className="mt-0.5 h-4 w-4 shrink-0" />
              {formOn ? (
                <span><T>Your inquiry form is on, so visitors can ask for a quote right on the page.</T></span>
              ) : (
                <span>
                  Turn on your <Link href={`/o/${orgId}/leads`} className="font-medium text-ink underline underline-offset-2">inquiry form</Link> to let visitors ask for a quote on the page.
                </span>
              )}
            </p>
          </CardBody>
        </Card>

        <Card id="booking">
          <CardHeader
            title="Online booking"
            description="Visitors pick a free time on your page. Each booking shows up under Bookings and as a new lead."
            action={
              <Link href={`/o/${orgId}/bookings`} className="text-sm font-medium text-brand-700">
                <T>Bookings</T>
              </Link>
            }
          />
          <CardBody>
            {owner ? (
              <ActionForm action={saveBookingSettings} hideSuccess={false} className="space-y-4">
                <input type="hidden" name="organizationId" value={orgId} />
                <CheckboxField name="enabled" label="Let visitors book a time" hint={page?.published ? undefined : "Shows once your page is published."} defaultChecked={booking.enabled} />
                <SelectField
                  name="slotMinutes"
                  label="A visit takes"
                  defaultValue={String(booking.slotMinutes)}
                  options={LENGTHS.map((m) => ({ value: String(m), label: lengthLabel(m) }))}
                />
                <fieldset>
                  <legend className="text-[13px] font-medium"><T>Days</T></legend>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {DAYS.map((d, i) => (
                      <label key={d} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line px-3 text-sm has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-surface">
                        <input type="checkbox" name="weekday" value={i + 1} defaultChecked={booking.weekdays.includes(i + 1)} className="sr-only" />
                        {d}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="grid grid-cols-2 gap-3">
                  <TextField name="dayStart" label="From" type="time" step={900} defaultValue={booking.dayStart} required />
                  <TextField name="dayEnd" label="Until" type="time" step={900} defaultValue={booking.dayEnd} required />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <TextField name="noticeHours" label="Notice (hours)" type="number" inputMode="numeric" min={0} max={336} defaultValue={String(booking.noticeHours)} required />
                  <TextField name="daysAhead" label="Days ahead" type="number" inputMode="numeric" min={1} max={60} defaultValue={String(booking.daysAhead)} required />
                </div>
                <TextField name="note" label="Note for visitors (optional)" defaultValue={booking.note} maxLength={300} placeholder="I'll call you to confirm." />
                <SubmitButton pendingLabel="Saving…"><T>Save booking</T></SubmitButton>
                <InlineFormMessage />
              </ActionForm>
            ) : (
              <p className="text-sm text-ink-soft">{booking.enabled ? "Booking is on." : "Booking is off."} Only the owner can change it.</p>
            )}
          </CardBody>
        </Card>

        <Card id="reviews">
          <CardHeader title="Reviews" description="When a customer has paid, their invoice asks them for a review. Your page shows the button too." />
          <CardBody>
            {owner ? (
              <ActionForm action={saveReviewLink} hideSuccess={false} className="space-y-4">
                <input type="hidden" name="organizationId" value={orgId} />
                <TextField
                  name="reviewLink"
                  label="Link to your review page"
                  type="url"
                  inputMode="url"
                  defaultValue={settings.reviewLink}
                  placeholder="https://g.page/r/…/review"
                  hint="On Google: open your Business Profile, tap “Ask for reviews” and copy the link. Any review site works."
                />
                <SubmitButton pendingLabel="Saving…"><T>Save link</T></SubmitButton>
                <InlineFormMessage />
              </ActionForm>
            ) : (
              <p className="text-sm text-ink-soft">{settings.reviewLink ? "A review link is set." : "No review link yet."} Only the owner can change it.</p>
            )}
          </CardBody>
        </Card>

        <WebsiteButtons
          siteUrl={env.siteUrl}
          pageUrl={page?.published && url ? url : null}
          bookingOn={booking.enabled}
          formUrl={formOn && form ? `${env.siteUrl}/f/${form.publicKey}` : null}
          inviteUrl={referrals?.url ?? null}
        />
      </div>
    </>
  );
}
