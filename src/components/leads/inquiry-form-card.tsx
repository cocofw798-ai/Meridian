import { T } from "@/components/i18n/lang-provider";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Icon } from "@/components/icons";
import { CopyField } from "@/components/ui/copy-field";
import { configureInquiryForm } from "@/modules/inquiry-forms/actions";
import type { InquiryFormSettings } from "@/modules/inquiry-forms/queries";

/** Share link for the public inquiry form, with on/off controls for owners/admins. */
export function InquiryFormCard({
  organizationId,
  form,
  siteUrl,
  canManage,
}: {
  organizationId: string;
  form: InquiryFormSettings;
  siteUrl: string;
  canManage: boolean;
}) {
  const live = form?.enabled ?? false;
  if (!live && !canManage) return null;

  return (
    <section className="relative overflow-hidden rounded-2xl bg-chrome p-5 text-white shadow-glow">
      <div aria-hidden className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-brand-500/25 blur-3xl" />
      <div className="relative flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-brand-400">
          <Icon name="link" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{live ? "Your inquiry form is live" : "Get inquiries straight into Meridian"}</h2>
          <p className="mt-0.5 text-sm text-chrome-soft">
            {live
              ? "Share this link on your website, Instagram bio or WhatsApp. Every message becomes a new lead."
              : "Turn on a simple contact form. Anyone with the link can send you a message."}
          </p>
        </div>
      </div>

      {live && form ? (
        <div className="relative mt-4 rounded-xl bg-surface p-3 text-ink">
          <CopyField label="Form link" value={`${siteUrl}/f/${form.publicKey}`} />
        </div>
      ) : null}

      {canManage ? (
        <div className="relative mt-4 flex flex-wrap gap-2">
          {live ? (
            <>
              <ActionForm action={configureInquiryForm} hideSuccess className="space-y-0">
                <input type="hidden" name="organizationId" value={organizationId} />
                <input type="hidden" name="intent" value="regenerate" />
                <SubmitButton variant="onDark" size="sm" pendingLabel="…">
                  <T>New link</T>
                </SubmitButton>
              </ActionForm>
              <ActionForm action={configureInquiryForm} hideSuccess className="space-y-0">
                <input type="hidden" name="organizationId" value={organizationId} />
                <input type="hidden" name="intent" value="disable" />
                <SubmitButton variant="onDark" size="sm" pendingLabel="…">
                  <T>Turn off</T>
                </SubmitButton>
              </ActionForm>
            </>
          ) : (
            <ActionForm action={configureInquiryForm} hideSuccess className="space-y-0">
              <input type="hidden" name="organizationId" value={organizationId} />
              <input type="hidden" name="intent" value="enable" />
              <SubmitButton variant="accent" pendingLabel="Turning on…">
                <T>Turn on inquiry form</T>
              </SubmitButton>
            </ActionForm>
          )}
        </div>
      ) : null}
    </section>
  );
}
