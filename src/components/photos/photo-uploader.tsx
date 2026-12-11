"use client";

import { T } from "@/components/i18n/lang-provider";
import { useActionState, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "@/components/icons";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { idleState } from "@/lib/action-state";
import { cn } from "@/lib/cn";
import { shrinkPhoto } from "@/lib/image-shrink";
import { addDocumentPhoto } from "@/modules/photos/actions";
import { PHOTO_MAX_LENGTH } from "@/modules/photos/limits";

const ATTEMPTS: [number, number][] = [
  [1600, 0.72],
  [1400, 0.66],
  [1200, 0.6],
  [1000, 0.56],
  [800, 0.5],
];

function Save() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={buttonClasses("primary", "sm")}>
      {pending ? "Adding…" : "Add photo"}
    </button>
  );
}

/** Pick or snap a photo, add a caption, and add it. */
export function PhotoUploader({ orgId, parentField, parentId }: { orgId: string; parentField: "quoteId" | "invoiceId" | "jobId"; parentId: string }) {
  const [image, setImage] = useState("");
  const [state, action] = useActionState(async (prev: typeof idleState, formData: FormData) => {
    const result = await addDocumentPhoto(prev, formData);
    if (result.status === "success") setImage("");
    return result;
  }, idleState);
  const [problem, setProblem] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setProblem(null);
    setReading(true);
    try {
      setImage(await shrinkPhoto(file, ATTEMPTS, PHOTO_MAX_LENGTH - 1000));
    } catch {
      setProblem("That photo could not be used. Try another one.");
    } finally {
      setReading(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="organizationId" value={orgId} />
      <input type="hidden" name="parentField" value={parentField} />
      <input type="hidden" name="parentId" value={parentId} />
      <input type="hidden" name="image" value={image} />
      {problem ? <Alert tone="error">{problem}</Alert> : null}
      {state.status === "error" && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      {image ? (
        <div className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="New photo" className="max-h-56 rounded-xl border border-line object-contain" />
          <label className="block">
            <span className="text-[13px] font-medium"><T>Caption (optional)</T></span>
            <input
              name="caption"
              maxLength={200}
              defaultValue={state.values?.caption ?? ""}
              placeholder="For example: the wall before we start"
              className="mt-1.5 block min-h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-base focus:border-brand-500 focus:outline-none sm:text-sm"
            />
          </label>
          <div className="flex gap-2">
            <Save />
            <button type="button" onClick={() => setImage("")} className={buttonClasses("ghost", "sm")}>
              <T>Cancel</T>
            </button>
          </div>
        </div>
      ) : (
        <label
          className={cn(
            "flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed border-line bg-muted/40 px-4 py-3 transition-colors hover:border-brand-500/60",
            reading && "opacity-70",
          )}
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface text-brand-700 shadow-soft-sm ring-1 ring-line">
            <Icon name="image" className="h-5 w-5" />
          </span>
          <span className="text-sm font-semibold">{reading ? "Reading the photo…" : "Snap or pick a photo"}</span>
          <input ref={input} type="file" accept="image/*" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} />
        </label>
      )}
    </form>
  );
}
