import { notFound } from "next/navigation";
import { InviteLanding } from "@/components/referrals/invite-landing";

/** Local design preview of an invite link's landing page. Never available in production. */
export default function InviteLandingPreview() {
  if (process.env.NODE_ENV === "production") notFound();
  return <InviteLanding name="Koster Tiling" code="k7mq2xpa" signedIn={false} />;
}
