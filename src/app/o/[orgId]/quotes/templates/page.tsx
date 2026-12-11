import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { ActionForm, InlineFormMessage, SubmitButton } from "@/components/ui/action-form";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Confirm } from "@/components/ui/confirm";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { formatMoney } from "@/lib/money";
import { can } from "@/lib/permissions";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { deleteQuoteTemplate } from "@/modules/quotes/actions";
import { listQuoteTemplates, templateTotalMinor } from "@/modules/quotes/templates";

export default async function QuoteTemplatesPage({ params }: PageProps<"/o/[orgId]/quotes/templates">) {
  const { orgId } = await params;
  const { role, organization } = await getOrganizationContext(orgId);
  const { ready, templates } = await listQuoteTemplates(orgId);
  const canWrite = can.writeQuotes(role);

  return (
    <>
      <Link href={`/o/${orgId}/quotes`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> <T>Quotes</T>
      </Link>
      <PageHeader title="Quote templates" description="Jobs you quote often, ready to start from: lines, options and note included." />
      <Card className="max-w-2xl overflow-hidden">
        {!ready ? (
          <EmptyState icon="repeat" title="Templates are almost here" description="They switch on with the next database update." />
        ) : templates.length === 0 ? (
          <EmptyState
            icon="repeat"
            title="No templates yet"
            description="Open a quote you're happy with and tap “Save as template”. Next time, start a new quote from it in one tap."
            action={canWrite ? <ButtonLink href={`/o/${orgId}/quotes`} variant="secondary"><T>Go to quotes</T></ButtonLink> : undefined}
          />
        ) : (
          <ul className="divide-y divide-line/70">
            {templates.map((t) => (
              <li key={t.id} className="px-4 py-3.5 sm:px-5">
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700">
                    <Icon name="repeat" className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{t.name}</p>
                    <p className="truncate text-sm text-ink-soft">
                      {t.title} · {t.items.length} {t.items.length === 1 ? "line" : "lines"}
                      {t.packageNames ? ` · ${t.packageNames.length} options` : ""}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums">{formatMoney(templateTotalMinor(t), organization.currencyCode)}</span>
                </div>
                {canWrite ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2 pl-13">
                    <ButtonLink href={`/o/${orgId}/quotes/new?template=${t.id}`} size="sm" variant="secondary">
                      <Icon name="plus" className="h-4 w-4" /> <T>New quote from this</T>
                    </ButtonLink>
                    <Confirm label="Delete">
                      <ActionForm action={deleteQuoteTemplate} hideSuccess className="space-y-1">
                        <input type="hidden" name="organizationId" value={orgId} />
                        <input type="hidden" name="templateId" value={t.id} />
                        <SubmitButton variant="danger" size="sm" pendingLabel="Deleting…"><T>Yes, delete template</T></SubmitButton>
                        <InlineFormMessage />
                      </ActionForm>
                    </Confirm>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
