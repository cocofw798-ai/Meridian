import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { TwoStepCard } from "@/components/two-step-card";
import { ThemePicker } from "@/components/theme-picker";

/** Preview of the account cards in Settings (local development only). */
export default function TwoStepPreview() {
  return (
    <main data-app className="mx-auto max-w-lg space-y-4 p-4">
      <Card>
        <CardHeader title="2-step login" description="After your password, Meridian also asks for a code from an app on your phone. Someone who learns your password still can't get in." />
        <CardBody>
          <TwoStepCard
            enabled={false}
            preview={{ factorId: "00000000-0000-4000-8000-000000000000", uri: "otpauth://totp/Meridian:sam%40example.com?secret=JBSWY3DPEHPK3PXP&issuer=Meridian", secret: "JBSWY3DPEHPK3PXP" }}
          />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="2-step login" description="When it's on." />
        <CardBody>
          <TwoStepCard enabled />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Appearance" description="Dark mode is easier on the eyes at night. Saved on this phone or computer." />
        <CardBody>
          <ThemePicker />
        </CardBody>
      </Card>
    </main>
  );
}
