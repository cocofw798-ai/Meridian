import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { loadSampleData, removeSampleData } from "@/modules/sample-data/actions";

/** Offer example data in an empty organization, or a way to remove it. */
export function SampleDataCard({ organizationId, mode }: { organizationId: string; mode: "offer" | "loaded" }) {
  if (mode === "loaded") {
    return (
      <div className="animate-enter mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-3.5 pl-4 text-sm text-ink">
        <Icon name="sparkles" className="h-5 w-5 shrink-0" />
        <span className="min-w-0 flex-1">You&apos;re looking at <strong>example data</strong>. Remove it when you&apos;re ready to start for real.</span>
        <ActionForm action={removeSampleData} hideSuccess className="space-y-1">
          <input type="hidden" name="organizationId" value={organizationId} />
          <SubmitButton variant="secondary" size="sm" pendingLabel="Removing…"><T>Remove example data</T></SubmitButton>
        </ActionForm>
      </div>
    );
  }
  return (
    <section className="animate-enter-scale mb-4 overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-card">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-400 via-brand-500 to-plum-500 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_8px_18px_-8px_rgb(16_185_129/0.7)]"><Icon name="sparkles" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold"><T>See Meridian in action</T></p>
          <p className="mt-0.5 text-sm text-ink-soft">
            <T>Fill your account with example leads, quotes and an invoice to explore everything, or to show someone how it works. Remove it with one tap.</T>
          </p>
          <ActionForm action={loadSampleData} hideSuccess className="mt-3 space-y-2">
            <input type="hidden" name="organizationId" value={organizationId} />
            <SubmitButton variant="primary" size="sm" pendingLabel="Adding examples…">
              Add example data <Icon name="arrowRight" className="h-4 w-4" />
            </SubmitButton>
          </ActionForm>
        </div>
      </div>
    </section>
  );
}
