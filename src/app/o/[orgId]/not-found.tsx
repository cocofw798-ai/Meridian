import { T } from "@/components/i18n/lang-provider";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default function NotFound() {
  return (
    <Card>
      <EmptyState
        title="Not found"
        description="This page doesn't exist, or you don't have access to it."
        action={<ButtonLink href="/organizations" variant="secondary"><T>Your organizations</T></ButtonLink>}
      />
    </Card>
  );
}
