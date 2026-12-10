import Link from "next/link";
import { CredentialRow } from "@/components/community/parts";
import { Icon } from "@/components/icons";
import { ActionForm, CheckboxField, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Confirm } from "@/components/ui/confirm";
import { SuggestField } from "@/components/ui/suggest-field";
import {
  addCredential,
  deleteCommunityProfile,
  deleteCredential,
  saveCommunityProfile,
  unblockPerson,
} from "@/modules/community/actions";
import type { CommunityProfile, Credential } from "@/modules/community/queries";
import { DEGREES, EDUCATION_STATUSES, WORK_STATUSES } from "@/modules/community/schema";

const options = (map: Record<string, string>) => Object.entries(map).map(([value, label]) => ({ value, label }));

function YearFields() {
  return (
    <div className="grid grid-cols-2 gap-3">
      <TextField name="start_year" label="From (year)" inputMode="numeric" maxLength={4} placeholder="2019" />
      <TextField name="end_year" label="To (year)" inputMode="numeric" maxLength={4} placeholder="2023" hint="Leave empty if ongoing." />
    </div>
  );
}

function AddCredential({ kind }: { kind: "education" | "work" }) {
  const education = kind === "education";
  return (
    <details className="group rounded-2xl border border-line bg-surface open:shadow-soft-sm">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-muted text-ink-soft">
          <Icon name={education ? "graduation" : "briefcase"} className="h-[18px] w-[18px]" />
        </span>
        {education ? "Add education" : "Add work"}
        <Icon name="plus" className="ml-auto h-4 w-4 text-ink-faint transition-transform group-open:rotate-45" />
      </summary>
      <ActionForm action={addCredential} className="border-t border-line p-4">
        <input type="hidden" name="kind" value={kind} />
        {education ? (
          <>
            <SuggestField
              name="place"
              kind="school"
              label="School, college or course provider"
              placeholder="Start typing, e.g. MIT"
              hint="Pick from the list, or type any school."
              maxLength={120}
              required
            />
            <SelectField name="degree" label="Degree" options={DEGREES.map(({ value, label }) => ({ value, label }))} defaultValue="" />
            <SuggestField name="field" kind="field" label="Field of study" placeholder="e.g. Mechanical Engineering" maxLength={90} />
          </>
        ) : (
          <>
            <SuggestField name="place" kind="company" label="Company or business" placeholder="Start typing" maxLength={120} required />
            <SuggestField name="title" kind="role" label="Your role" placeholder="e.g. Owner, Electrician" maxLength={120} required />
          </>
        )}
        <SelectField
          name="status"
          label={education ? "Where are you with it?" : "Still there?"}
          options={options(education ? EDUCATION_STATUSES : WORK_STATUSES)}
        />
        <YearFields />
        <SubmitButton variant="secondary" pendingLabel="Adding…">
          {education ? "Add education" : "Add work"}
        </SubmitButton>
      </ActionForm>
    </details>
  );
}

export type EditorViewProps = {
  userId: string;
  me: CommunityProfile | null;
  displayName: string | null;
  credentials: Credential[];
  blocked: Array<{ id: string; name: string | null }>;
  welcome?: boolean;
};

export function EditorView({ userId, me, displayName, credentials, blocked, welcome }: EditorViewProps) {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="animate-enter">
        <h1 className="text-[34px] leading-[1.04] sm:text-5xl">{me ? "Your profile." : "Make your profile."}</h1>
        <p className="mt-2 text-[15px] text-ink-soft">
          {me ? (
            <>
              This is what other Meridian users see.{" "}
              <Link href={`/community/u/${userId}`} className="font-medium text-ink underline">
                View it
              </Link>
            </>
          ) : (
            "Other people signed in to Meridian will see this. Keep it to what you'd put on a business card."
          )}
        </p>
      </header>

      {welcome ? <Alert tone="success">You&apos;re in. Now add where you studied and where you&apos;ve worked.</Alert> : null}

      <Card>
        <CardHeader title="About you" />
        <CardBody>
          <ActionForm action={saveCommunityProfile}>
            <TextField name="name" label="Name" defaultValue={me?.name ?? displayName ?? ""} maxLength={80} autoComplete="name" required />
            <TextField
              name="headline"
              label="Headline"
              defaultValue={me?.headline}
              maxLength={120}
              required
              placeholder="Owner at Ann's Tiling · bathrooms and kitchens"
              hint="One line about what you do."
            />
            <TextAreaField
              name="about"
              label="About (optional)"
              defaultValue={me?.about}
              maxLength={2000}
              rows={5}
              placeholder="What you do, who you work with, what you're looking for."
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField name="location" label="Town or city (optional)" defaultValue={me?.location} maxLength={80} placeholder="Porto" />
              <TextField
                name="website"
                label="Website (optional)"
                defaultValue={me?.website}
                maxLength={200}
                inputMode="url"
                placeholder="https://"
              />
            </div>
            <CheckboxField name="open_to_work" label="Open to work" hint="Shows a badge so people know you're open to jobs or new clients." defaultChecked={me?.open_to_work ?? false} />
            <CheckboxField
              name="accepts_messages"
              label="People can message me"
              hint="Turn off to stop new conversations. Existing ones stay."
              defaultChecked={me?.accepts_messages ?? true}
            />
            <SubmitButton variant="signal" pendingLabel="Saving…">
              {me ? "Save profile" : "Create profile"}
            </SubmitButton>
          </ActionForm>
        </CardBody>
      </Card>

      {me ? (
        <>
          <section id="credentials" className="scroll-mt-24 space-y-3">
            <div>
              <h2 className="text-lg font-semibold">Education and work</h2>
              <p className="text-sm text-ink-soft">Studying, graduated, didn&apos;t finish, working now or before: all of it counts.</p>
            </div>
            {credentials.length > 0 ? (
              <ul className="divide-y divide-line rounded-2xl border border-line bg-surface px-4 shadow-card">
                {credentials.map((c) => (
                  <CredentialRow
                    key={c.id}
                    credential={c}
                    action={
                      <ActionForm action={deleteCredential} className="space-y-0">
                        <input type="hidden" name="credentialId" value={c.id} />
                        <button
                          type="submit"
                          aria-label={`Remove ${c.place}`}
                          className="grid h-10 w-10 place-items-center rounded-xl text-ink-faint hover:bg-red-50 hover:text-red-700"
                        >
                          <Icon name="trash" className="h-[18px] w-[18px]" />
                        </button>
                      </ActionForm>
                    }
                  />
                ))}
              </ul>
            ) : null}
            <div className="grid gap-3">
              {/* Re-mounted after each add, so the form starts empty again. */}
              <AddCredential key={`education-${credentials.length}`} kind="education" />
              <AddCredential key={`work-${credentials.length}`} kind="work" />
            </div>
          </section>

          {blocked.length > 0 ? (
            <Card id="blocked" className="scroll-mt-24">
              <CardHeader title="Blocked" description="They can't see you, and you can't see them." />
              <ul className="divide-y divide-line">
                {blocked.map((b) => (
                  <li key={b.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{b.name ?? "Someone"}</span>
                    <ActionForm action={unblockPerson} className="space-y-0">
                      <input type="hidden" name="userId" value={b.id} />
                      <SubmitButton variant="ghost" size="sm" pendingLabel="Unblocking…">
                        Unblock
                      </SubmitButton>
                    </ActionForm>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <div className="rounded-2xl border border-line px-4 py-3">
            <Confirm label="Delete my community profile">
              <ActionForm action={deleteCommunityProfile} className="space-y-3">
                <p className="text-sm text-ink-soft">
                  Removes your profile, posts, education and work from the community. Your businesses aren&apos;t touched. Messages you already sent stay
                  with the people you sent them to.
                </p>
                <SubmitButton variant="danger" pendingLabel="Deleting…">
                  Yes, delete my profile
                </SubmitButton>
              </ActionForm>
            </Confirm>
          </div>
        </>
      ) : null}
    </div>
  );
}

