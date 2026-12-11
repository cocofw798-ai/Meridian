import "server-only";
import { createClient } from "@/lib/supabase/server";

export type SentMessage = {
  id: string;
  channel: "email" | "sms";
  recipient: string;
  status: "sending" | "sent" | "failed";
  automatic: boolean;
  error: string | null;
  createdAt: string;
};

/** What Meridian sent for one quote or invoice, newest first. Empty until the migration is applied. */
export async function listSentMessages(orgId: string, targetId: string): Promise<SentMessage[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("outbound_messages")
    .select("id, channel, recipient, status, automatic, error, created_at")
    .eq("organization_id", orgId)
    .eq("target_id", targetId)
    .order("created_at", { ascending: false })
    .limit(8);
  if (error || !data) return [];
  return data.map((r) => ({
    id: r.id,
    channel: r.channel === "sms" ? "sms" : "email",
    recipient: r.recipient,
    status: r.status === "sent" || r.status === "failed" ? r.status : "sending",
    automatic: r.automatic,
    error: r.error,
    createdAt: r.created_at,
  }));
}

/** Whether automatic reminders are on. Null until the migration is applied. */
export async function getAutoReminders(orgId: string): Promise<{ byEmail: boolean; bySms: boolean } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("organizations").select("remind_by_email, remind_by_sms").eq("id", orgId).maybeSingle();
  if (error || !data) return null;
  return { byEmail: data.remind_by_email, bySms: data.remind_by_sms };
}
