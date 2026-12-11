"use client";

import { T } from "@/components/i18n/lang-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

/** Keeps the app shell usable when one page fails, and shows a reference code. */
export default function OrgError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Card>
      <EmptyState
        title="Something went wrong on this page"
        description={`Please try again. If it keeps happening, share this reference: ${error.digest ?? "unknown"}`}
        action={<Button variant="secondary" onClick={() => reset()}><T>Try again</T></Button>}
      />
    </Card>
  );
}
