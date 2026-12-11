import { T } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { PhotoUploader } from "@/components/photos/photo-uploader";
import { ActionForm, InlineFormMessage, SubmitButton } from "@/components/ui/action-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { removeDocumentPhoto } from "@/modules/photos/actions";
import type { DocumentPhoto } from "@/modules/photos/queries";

/** Photos on a quote or invoice: shown to the customer on the link. */
export function PhotosCard({
  orgId,
  parentField,
  parentId,
  photos,
  editable,
  kind,
}: {
  orgId: string;
  parentField: "quoteId" | "invoiceId" | "jobId";
  parentId: string;
  photos: DocumentPhoto[];
  editable: boolean;
  kind: "quote" | "invoice" | "job";
}) {
  if (!editable && photos.length === 0) return null;
  return (
    <Card>
      <CardHeader
        title="Photos"
        description={
          kind === "job"
            ? `${photos.length} of 30 · before and after, for your team. Customers don't see these.`
            : photos.length
              ? `${photos.length} of 8 · the customer sees them on the ${kind} link.`
              : `Show the situation, a material or the finished work. The customer sees them on the ${kind} link.`
        }
      />
      <CardBody className="space-y-4">
        {photos.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((p) => (
              <li key={p.id} className="space-y-1.5">
                <a href={`/o/${orgId}/photos/${p.id}`} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-line bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/o/${orgId}/photos/${p.id}`} alt={p.caption ?? "Photo"} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                </a>
                {p.caption ? <p className="text-xs break-words text-ink-soft">{p.caption}</p> : null}
                {editable ? (
                  <ActionForm action={removeDocumentPhoto} hideSuccess className="space-y-1">
                    <input type="hidden" name="organizationId" value={orgId} />
                    <input type="hidden" name="photoId" value={p.id} />
                    <SubmitButton variant="ghost" size="sm" className="-ml-3 text-red-700" pendingLabel="Removing…">
                      <Icon name="trash" className="h-4 w-4" /> <T>Remove</T>
                    </SubmitButton>
                    <InlineFormMessage />
                  </ActionForm>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        {editable && photos.length < (kind === "job" ? 30 : 8) ? <PhotoUploader orgId={orgId} parentField={parentField} parentId={parentId} /> : null}
      </CardBody>
    </Card>
  );
}
