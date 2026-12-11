"use server";

import { after } from "next/server";
import { notifyBusiness } from "@/modules/notifications/push";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { friendlyDbError } from "@/lib/db-errors";
import { pickLocale, translateState } from "@/lib/i18n/public";
import { inquiryInput } from "@/modules/leads/schema";

/** Owners/admins: turn the public form on or off, or replace its link. */
export async function configureInquiryForm(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = z
    .object({
      organizationId: z.uuid(),
      intent: z.enum(["enable", "disable", "regenerate"]),
    })
    .safeParse(formValues(formData, ["organizationId", "intent"]));
  if (!parsed.success) return errorState("Invalid request.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("configure_inquiry_form", {
    p_organization_id: parsed.data.organizationId,
    p_enabled: parsed.data.intent !== "disable",
    p_regenerate: parsed.data.intent === "regenerate",
  });
  if (error) return errorState(friendlyDbError(error));

  refresh();
  const messages = {
    enable: "Your inquiry form is live.",
    disable: "Your inquiry form is turned off.",
    regenerate: "New link created. The old link no longer works.",
  };
  return { status: "success", message: messages[parsed.data.intent] };
}

/** Public, unauthenticated: submit an inquiry to an organization's form. */
export async function submitInquiry(prev: ActionState, formData: FormData): Promise<ActionState> {
  return translateState(await sendInquiry(prev, formData), pickLocale(null, formData.get("lang")));
}

async function sendInquiry(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = formValues(formData, ["key", "name", "email", "phone", "company", "message", "website"]);

  // Honeypot: real people never see or fill the "website" field.
  if (values.website) return { status: "success" };

  const key = z.string().regex(/^[0-9a-f]{32}$/).safeParse(values.key);
  if (!key.success) return errorState("This form is not available.");

  const parsed = inquiryInput.safeParse(values);
  if (!parsed.success) {
    return errorState("Please check the highlighted fields.", {
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    });
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_inquiry", {
    p_public_key: key.data,
    p_name: parsed.data.name,
    p_email: parsed.data.email ?? "",
    p_phone: parsed.data.phone ?? "",
    p_company: parsed.data.company ?? "",
    p_message: parsed.data.message ?? "",
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.startsWith("form not found")) return errorState("This form is no longer accepting inquiries.");
    if (msg.startsWith("too many submissions")) {
      return errorState("This form is receiving a lot of messages right now. Please try again in an hour.", { values });
    }
    console.error("[inquiry] submit failed", error.code);
    return errorState("We couldn't send your message. Please try again.", { values });
  }

  const who = parsed.data.name;
  const said = parsed.data.message ? `: ${parsed.data.message.slice(0, 120)}` : "";
  after(() =>
    notifyBusiness("form", key.data, ({ organizationId }) => ({
      title: "New inquiry",
      body: `${who}${said}`,
      url: `/o/${organizationId}/leads`,
      tag: "lead",
    })),
  );
  return { status: "success" };
}
