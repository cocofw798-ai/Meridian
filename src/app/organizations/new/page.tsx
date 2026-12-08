import type { Metadata } from "next";
import { TopBar } from "@/components/top-bar";
import { OrganizationFields } from "@/components/org/organization-fields";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { createOrganization } from "@/modules/organizations/actions";

export const metadata: Metadata = { title: "Create organization" };

export default function NewOrganizationPage() {
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-lg px-4 py-8">
        <PageHeader title="Create your organization" description="You'll be its owner. You can change these later." />
        <Card>
          <CardBody>
            <ActionForm action={createOrganization}>
              <OrganizationFields />
              <SubmitButton className="w-full" pendingLabel="Creating…">
                Create organization
              </SubmitButton>
            </ActionForm>
          </CardBody>
        </Card>
      </main>
    </>
  );
}
