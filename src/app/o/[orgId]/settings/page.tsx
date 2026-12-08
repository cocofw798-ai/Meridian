import { OrganizationFields } from "@/components/org/organization-fields";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/action-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { can } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { updateProfile } from "@/modules/auth/actions";
import { updateOrganization } from "@/modules/organizations/actions";
import { getOrganizationContext } from "@/modules/organizations/queries";

export default async function SettingsPage({ params }: PageProps<"/o/[orgId]/settings">) {
  const { orgId } = await params;
  const { organization, role, userId } = await getOrganizationContext(orgId);
  const editable = can.editSettings(role);

  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle();

  return (
    <>
      <PageHeader title="Settings" />
      <div className="max-w-lg space-y-4">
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
