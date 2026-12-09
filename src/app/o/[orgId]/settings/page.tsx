import { OrganizationFields } from "@/components/org/organization-fields";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { ActionForm, SubmitButton, TextAreaField, TextField } from "@/components/ui/action-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { updateProfile } from "@/modules/auth/actions";
import { updateOrganization, updatePaymentSettings } from "@/modules/organizations/actions";
import { getOrganizationContext, getPaymentSettings } from "@/modules/organizations/queries";

export default async function SettingsPage({ params }: PageProps<"/o/[orgId]/settings">) {
  const { orgId } = await params;
  const { organization, role, userId } = await getOrganizationContext(orgId);
  const editable = can.editSettings(role);

  const payment = await getPaymentSettings(orgId);
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle();

  return (
    <>
      <PageHeader title="Settings" />
      <div className="max-w-lg space-y-4">
        <Link href={`/o/${orgId}/members`} className="lift flex items-center gap-3 rounded-2xl border border-line/80 bg-surface p-4 shadow-card">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name="team" /></span>
          <span className="flex-1">
            <span className="block font-medium">Team</span>
            <span className="block text-sm text-ink-soft">Invite people and manage roles</span>
          </span>
          <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
        </Link>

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
              {editable ? <SubmitButton>Save payment details</SubmitButton> : null}
            </ActionForm>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Organization"
            description={editable ? undefined : "Only owners can change these settings."}
          />
          <CardBody>
            <ActionForm action={updateOrganization}>
              <input type="hidden" name="organizationId" value={orgId} />
              <OrganizationFields defaults={organization} disabled={!editable} />
              {editable ? <SubmitButton>Save organization</SubmitButton> : null}
            </ActionForm>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Your profile" description="Shown to people in your organizations." />
          <CardBody>
            <ActionForm action={updateProfile}>
              <TextField name="displayName" label="Your name" defaultValue={profile?.display_name} required maxLength={100} autoComplete="name" />
              <SubmitButton>Save profile</SubmitButton>
            </ActionForm>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
