import { T } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { LinkedQuotes } from "@/components/quotes/linked-quotes";
import { LeadFields } from "@/components/leads/lead-fields";
import { StatusPicker } from "@/components/leads/status-picker";
import { ActionForm, InlineFormMessage, SubmitButton, TextAreaField } from "@/components/ui/action-form";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { whatsappUrl } from "@/lib/whatsapp";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Confirm } from "@/components/ui/confirm";
import { dateTime, relativeTime } from "@/lib/format";
import { can } from "@/lib/permissions";
import { addLeadNote, assignLead, convertLead, deleteLead, deleteLeadNote, updateLead } from "@/modules/leads/actions";
import { getLead, getLeadAssignee, listLeadNotes } from "@/modules/leads/queries";
import { UpgradeNote } from "@/components/billing/upgrade-note";
import { SelectField } from "@/components/ui/action-form";
import { getPlanInfo } from "@/modules/billing/queries";
import { listMembers } from "@/modules/members/queries";
import { STATUS_META } from "@/modules/leads/status";
import { getOrganizationContext } from "@/modules/organizations/queries";
import { listQuotes } from "@/modules/quotes/queries";

export default async function LeadPage({ params }: PageProps<"/o/[orgId]/leads/[leadId]">) {
  const { orgId, leadId } = await params;
  const { role, userId, organization } = await getOrganizationContext(orgId);
  const [lead, notes, quotes, assignee, plan, members] = await Promise.all([
    getLead(orgId, leadId),
    listLeadNotes(orgId, leadId),
    listQuotes(orgId, { leadId }),
    getLeadAssignee(orgId, leadId),
    getPlanInfo(orgId),
    listMembers(orgId),
  ]);
  const canWrite = can.writeLeads(role);
  const tz = organization.timezone;
  const meta = STATUS_META[lead.status];
  const phoneDigits = lead.phone?.replace(/[^\d+]/g, "");

  return (
    <>
      <Link href={`/o/${orgId}/leads`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <Icon name="chevronLeft" className="h-4 w-4" /> <T>Leads</T>
      </Link>

      {/* Header */}
      <div className="mb-5 flex items-start gap-4">
        <Avatar name={lead.name} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-[26px] leading-tight break-words sm:text-3xl">{lead.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
            <Badge tone={meta.tone} dot>{meta.label}</Badge>
            {lead.company ? <span className="inline-flex items-center gap-1"><Icon name="building" className="h-4 w-4" />{lead.company}</span> : null}
            <span>· {lead.source === "form" ? "Inquiry form" : lead.source === "booking" ? "Online booking" : "Added manually"} · {relativeTime(lead.createdAt, tz)}</span>
          </div>
        </div>
      </div>

      {/* Quick contact actions */}
      {lead.email || lead.phone ? (
        <div className="mb-5 grid grid-cols-2 gap-2 sm:flex">
          {lead.phone ? (
            <a href={`tel:${phoneDigits}`} className={buttonClasses("secondary", "md")}>
              <Icon name="phone" className="h-4 w-4" /> <T>Call</T>
            </a>
          ) : null}
          {phoneDigits ? (
            <a href={whatsappUrl(lead.phone, `Hi ${lead.name.trim().split(/\s+/)[0]}, `)} target="_blank" rel="noopener noreferrer" className={buttonClasses("secondary", "md")}>
              <T>WhatsApp</T>
            </a>
          ) : null}
          {lead.email ? (
            <a href={`mailto:${lead.email}`} className={buttonClasses("secondary", "md", "col-span-2 sm:col-span-1")}>
              <Icon name="mail" className="h-4 w-4" /> <T>Email</T>
            </a>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          {canWrite ? (
            <Card>
              <CardHeader title="Stage" description={meta.hint} />
              <CardBody>
                <StatusPicker organizationId={orgId} leadId={lead.id} status={lead.status} />
              </CardBody>
            </Card>
          ) : null}

          {assignee.available && canWrite ? (
            <Card>
              <CardHeader title="Who has this lead" description="The person following it up. They can filter their leads with Mine." />
              <CardBody>
                {plan.plan === "team" ? (
                  <ActionForm action={assignLead} className="flex flex-wrap items-end gap-2 space-y-0">
                    <input type="hidden" name="organizationId" value={orgId} />
                    <input type="hidden" name="leadId" value={lead.id} />
                    <div className="min-w-48 flex-1">
                      <SelectField
                        name="assignee"
                        label="Given to"
                        defaultValue={assignee.userId ?? ""}
                        options={[
                          { value: "", label: "Nobody yet" },
                          ...members.map((m) => ({ value: m.userId, label: m.userId === userId ? `${m.displayName ?? m.email} (you)` : (m.displayName ?? m.email) })),
                        ]}
                      />
                    </div>
                    <SubmitButton variant="secondary"><T>Save</T></SubmitButton>
                  </ActionForm>
                ) : (
                  <UpgradeNote orgId={orgId} plan="team" title="Give leads to people">
                    <T>Team lets you hand a lead to someone and see who&rsquo;s following up what.</T>
                  </UpgradeNote>
                )}
              </CardBody>
            </Card>
          ) : null}

          {lead.message ? (
            <Card>
              <CardHeader title="Their message" />
              <CardBody>
                <p className="leading-relaxed whitespace-pre-wrap break-words">{lead.message}</p>
              </CardBody>
            </Card>
          ) : null}

          {/* Notes */}
          <Card>
            <CardHeader title={`Notes${notes.length ? ` (${notes.length})` : ""}`} description="Visible to everyone in your organization." />
            {notes.length > 0 ? (
              <ol className="divide-y divide-line/70">
                {notes.map((n) => (
                  <li key={n.id} className="flex gap-3 px-4 py-3.5 sm:px-5">
                    <Avatar name={n.authorName ?? "?"} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">
                        <span className="font-medium">{n.authorName ?? "Unknown"}</span>{" "}
                        <span className="text-ink-faint" title={dateTime(n.createdAt, tz)}>· {relativeTime(n.createdAt, tz)}</span>
                      </p>
                      <p className="mt-0.5 text-[15px] leading-relaxed whitespace-pre-wrap break-words">{n.body}</p>
                      {n.authorId === userId || can.deleteLeads(role) ? (
                        <ActionForm action={deleteLeadNote} hideSuccess className="mt-1 space-y-1">
                          <input type="hidden" name="organizationId" value={orgId} />
                          <input type="hidden" name="noteId" value={n.id} />
                          <InlineFormMessage />
                          <SubmitButton variant="ghost" size="sm" className="-ml-3" pendingLabel="Deleting…"><T>Delete</T></SubmitButton>
                        </ActionForm>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            ) : null}
            {canWrite ? (
              <CardBody className={notes.length ? "border-t border-line/70" : undefined}>
                <ActionForm action={addLeadNote} hideSuccess>
                  <input type="hidden" name="organizationId" value={orgId} />
                  <input type="hidden" name="leadId" value={lead.id} />
                  <TextAreaField name="body" label="Add a note" placeholder="Called them, sending a quote on Friday…" rows={3} maxLength={5000} />
                  <SubmitButton size="sm" pendingLabel="Saving…"><T>Save note</T></SubmitButton>
                </ActionForm>
              </CardBody>
            ) : notes.length === 0 ? (
              <CardBody><p className="text-sm text-ink-soft"><T>No notes yet.</T></p></CardBody>
            ) : null}
          </Card>
        </div>

        <div className="space-y-4">
          <LinkedQuotes orgId={orgId} quotes={quotes} newHref={`/o/${orgId}/quotes/new?lead=${lead.id}`} canWrite={can.writeQuotes(role)} />

          {/* Customer conversion */}
          <Card>
            <CardBody className="py-5">
              {lead.contactId ? (
                <>
                  <p className="flex items-center gap-2 font-medium"><Icon name="check" className="h-5 w-5 text-brand-600" /> <T>Customer created</T></p>
                  <Link href={`/o/${orgId}/customers/${lead.contactId}`} className={buttonClasses("secondary", "md", "mt-3 w-full")}>
                    Open customer <Icon name="arrowRight" className="h-4 w-4" />
                  </Link>
                </>
              ) : canWrite ? (
                <>
                  <p className="font-medium"><T>Ready to work together?</T></p>
                  <p className="mt-1 text-sm text-ink-soft"><T>Creates a customer with these details and marks the lead as won.</T></p>
                  <ActionForm action={convertLead} className="mt-3 space-y-2">
                    <input type="hidden" name="organizationId" value={orgId} />
                    <input type="hidden" name="leadId" value={lead.id} />
                    <SubmitButton className="w-full" pendingLabel="Converting…"><T>Convert to customer</T></SubmitButton>
                  </ActionForm>
                </>
              ) : (
                <p className="text-sm text-ink-soft"><T>Not a customer yet.</T></p>
              )}
            </CardBody>
          </Card>

          {/* Details */}
          <Card>
            <CardHeader title="Details" />
            <CardBody>
              <dl className="space-y-3 text-sm">
                <div><dt className="text-ink-soft"><T>Email</T></dt><dd className="break-all">{lead.email ?? "—"}</dd></div>
                <div><dt className="text-ink-soft"><T>Phone</T></dt><dd>{lead.phone ?? "—"}</dd></div>
                <div><dt className="text-ink-soft"><T>Received</T></dt><dd>{dateTime(lead.createdAt, tz)}</dd></div>
                <div><dt className="text-ink-soft"><T>Stage changed</T></dt><dd>{dateTime(lead.statusChangedAt, tz)}</dd></div>
              </dl>
              {canWrite ? (
                <details className="group mt-4">
                  <summary className={buttonClasses("secondary", "sm", "w-full cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>
                    <T>Edit details</T>
                  </summary>
                  <ActionForm action={updateLead} className="mt-4">
                    <input type="hidden" name="organizationId" value={orgId} />
                    <input type="hidden" name="leadId" value={lead.id} />
                    <LeadFields defaults={lead} />
                    <SubmitButton className="w-full"><T>Save changes</T></SubmitButton>
                  </ActionForm>
                </details>
              ) : null}
            </CardBody>
          </Card>

          {can.deleteLeads(role) ? (
            <Confirm label="Delete lead…">
              <ActionForm action={deleteLead}>
                <input type="hidden" name="organizationId" value={orgId} />
                <input type="hidden" name="leadId" value={lead.id} />
                <SubmitButton variant="danger" className="w-full" pendingLabel="Deleting…"><T>Yes, delete this lead and its notes</T></SubmitButton>
              </ActionForm>
            </Confirm>
          ) : null}
        </div>
      </div>
    </>
  );
}
