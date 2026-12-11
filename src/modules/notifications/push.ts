import "server-only";
import { adminConfigured, createAdminClient } from "@/lib/supabase/admin";
import { generatePushKeys, sendToDevice, type PushDevice, type PushKeys } from "./web-push";

/** Who the push services can contact about our messages. */
const SUBJECT = "mailto:avenordigitalstudios@gmail.com";

export type PushMessage = { title: string; body: string; url: string; tag?: string };

let cached: PushKeys | null = null;

/**
 * The key pair that signs pushes: from VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY
 * if set, otherwise made once and kept in the database. Push needs the
 * server's secret key (SUPABASE_SECRET_KEY); without it, push stays off.
 */
export async function getPushKeys(): Promise<PushKeys | null> {
  if (cached) return cached;
  const envPublic = process.env.VAPID_PUBLIC_KEY;
  const envPrivate = process.env.VAPID_PRIVATE_KEY;
  if (envPublic && envPrivate) return (cached = { publicKey: envPublic, privateKey: envPrivate });
  if (!adminConfigured()) return null;

  const admin = createAdminClient();
  const read = await admin.rpc("push_keys");
  if (read.error) return null; // not set up yet (migration pending)
  let row = read.data?.[0];
  if (!row) {
    const fresh = generatePushKeys();
    const stored = await admin.rpc("push_keys", { p_public: fresh.publicKey, p_private: fresh.privateKey });
    if (stored.error) return null;
    row = stored.data?.[0];
  }
  if (!row) return null;
  return (cached = { publicKey: row.public_key, privateKey: row.private_key });
}

/** The public half, for the browser to subscribe with. Null when push is off. */
export async function getPushPublicKey(): Promise<string | null> {
  try {
    return (await getPushKeys())?.publicKey ?? null;
  } catch {
    return null;
  }
}

async function deliver(devices: PushDevice[], message: PushMessage) {
  const keys = await getPushKeys();
  if (!keys || devices.length === 0) return;
  const admin = createAdminClient();
  const results = await Promise.all(devices.map((d) => sendToDevice(d, message, keys, SUBJECT)));
  await Promise.all(
    results.map((r, i) => (r === "gone" ? admin.rpc("forget_push_subscription", { p_endpoint: devices[i].endpoint }) : null)),
  );
}

/**
 * Tells everyone in a business that a customer did something: sent an
 * inquiry ("form", by form key), booked ("page", by slug) or answered a
 * quote ("quote", by quote key). Never throws: a failed push must never
 * break what the customer did.
 */
export async function notifyBusiness(
  kind: "form" | "page" | "quote",
  ref: string,
  build: (where: { organizationId: string; targetId: string | null }) => PushMessage,
) {
  try {
    if (!adminConfigured()) return;
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("push_targets", { p_kind: kind, p_ref: ref });
    if (error || !data?.length) return;
    const first = data[0];
    await deliver(data, build({ organizationId: first.organization_id, targetId: first.target_id }));
  } catch (e) {
    console.error("[push] notify failed", e instanceof Error ? e.message : "unknown");
  }
}

/** Sends a test to the devices of the signed-in person. */
export async function sendTestTo(devices: PushDevice[]) {
  await deliver(devices, { title: "Meridian", body: "Notifications work on this device.", url: "/organizations", tag: "test" });
}
