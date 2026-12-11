"use client";

import { useActionState, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "@/components/icons";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { idleState } from "@/lib/action-state";
import { LOGO_MAX_LENGTH } from "@/lib/logo";
import { updateLogo } from "@/modules/organizations/actions";

/** Tries ever smaller sizes until the image fits what the database accepts. */
const ATTEMPTS: [maxSide: number, quality: number][] = [
  [480, 0.9],
  [400, 0.85],
  [320, 0.8],
  [256, 0.75],
  [200, 0.7],
];

/**
 * Resizes and re-encodes the picked image in the browser. Re-drawing it
 * also drops anything that is not pixels (metadata, scripts in SVG files).
 */
async function shrinkImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("not an image");
  if (file.size > 20 * 1024 * 1024) throw new Error("too large");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const width = img.naturalWidth || 480;
    const height = img.naturalHeight || 480;
    for (const [maxSide, quality] of ATTEMPTS) {
      const scale = Math.min(1, maxSide / Math.max(width, height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no canvas");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      let data = canvas.toDataURL("image/webp", quality);
      // Browsers that cannot write WebP hand back PNG instead.
      if (!data.startsWith("data:image/webp")) data = canvas.toDataURL("image/png");
      if (data.length <= LOGO_MAX_LENGTH - 1000) return data;
    }
    throw new Error("too large");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={buttonClasses("primary", "sm")}>
      {pending ? "Saving…" : "Save logo"}
    </button>
  );
}

export function LogoUploader({
  orgId,
  businessName,
  current,
  editable,
}: {
  orgId: string;
  businessName: string;
  current: string | null;
  editable: boolean;
}) {
  const [state, action] = useActionState(updateLogo, idleState);
  const [logo, setLogo] = useState<string | null>(current);
  const [problem, setProblem] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const changed = logo !== current;

  // After a save the page refreshes with the stored logo: start from that.
  const [stored, setStored] = useState(current);
  if (stored !== current) {
    setStored(current);
    setLogo(current);
  }

  async function pick(file: File | undefined) {
    if (!file) return;
    setProblem(null);
    setReading(true);
    try {
      setLogo(await shrinkImage(file));
    } catch {
      setProblem("That file could not be used. Pick a PNG or JPG image.");
    } finally {
      setReading(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="organizationId" value={orgId} />
      <input type="hidden" name="logo" value={logo ?? ""} />
      {problem ? <Alert tone="error">{problem}</Alert> : null}
      {state.status === "error" && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      {state.status === "success" && state.message && !changed ? <Alert tone="success">{state.message}</Alert> : null}

      <div className="flex items-center gap-4">
        <span className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-white p-1.5">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt={`${businessName} logo`} className="max-h-full max-w-full object-contain" />
          ) : (
            <span aria-hidden className="grid h-12 w-12 place-items-center rounded-xl bg-ink text-2xl font-semibold text-surface">
              {businessName.trim().charAt(0).toUpperCase()}
            </span>
          )}
        </span>
        {editable ? (
          <div className="flex flex-wrap gap-2">
            <label className={buttonClasses("secondary", "sm", "cursor-pointer")}>
              <Icon name="plus" className="h-4 w-4" />
              {reading ? "Reading…" : logo ? "Change image" : "Choose image"}
              <input
                ref={input}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/*"
                className="sr-only"
                onChange={(e) => void pick(e.target.files?.[0])}
              />
            </label>
            {logo ? (
              <button type="button" onClick={() => setLogo(null)} className={buttonClasses("ghost", "sm", "text-ink-soft")}>
                Remove
              </button>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-ink-soft">Only owners can change the logo.</p>
        )}
      </div>

      {editable && changed ? (
        <div className="flex items-center gap-3">
          <SaveButton />
          <button type="button" onClick={() => setLogo(current)} className="text-sm text-ink-soft hover:text-ink">
            Cancel
          </button>
        </div>
      ) : null}
    </form>
  );
}
