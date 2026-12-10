import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * A small Stripe client over its REST API (no SDK needed for the few calls
 * billing makes). Set STRIPE_SECRET_KEY in Vercel to switch payments on; a
 * test key (sk_test_...) works the same with test cards.
 */
const API = "https://api.stripe.com/v1";

export function stripeConfigured(): boolean {
  return /^(sk|rk)_(test|live)_/.test(process.env.STRIPE_SECRET_KEY ?? "");
}

export class StripeError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

type Params = { [key: string]: string | number | boolean | null | undefined | Params | Array<string | number | Params> };

/** Stripe's form encoding: a[b][0][c]=d. */
export function encodeParams(params: Params, prefix = "", out = new URLSearchParams()): URLSearchParams {
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    const name = prefix ? `${prefix}[${key}]` : key;
    if (Array.isArray(value)) {
      value.forEach((item, i) => {
        if (typeof item === "object") encodeParams(item, `${name}[${i}]`, out);
        else out.append(`${name}[${i}]`, String(item));
      });
    } else if (typeof value === "object") {
      encodeParams(value, name, out);
    } else {
      out.append(name, String(value));
    }
  }
  return out;
}

export async function stripe<T>(method: "GET" | "POST", path: string, params: Params = {}, idempotencyKey?: string): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new StripeError("Stripe is not configured", 503);
  const body = encodeParams(params);
  const url = method === "GET" && body.size ? `${API}${path}?${body}` : `${API}${path}`;
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      ...(method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: method === "POST" ? body : undefined,
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: string } };
  if (!res.ok) {
    throw new StripeError(json.error?.message ?? `Stripe request failed (${res.status})`, res.status, json.error?.code);
  }
  return json as T;
}

/**
 * Checks a webhook's Stripe-Signature header: an HMAC-SHA256 of
 * "<timestamp>.<raw body>" with the endpoint's signing secret, made within
 * the last five minutes.
 */
export function verifyStripeSignature(payload: string, header: string | null, secret: string, now = Date.now()): boolean {
  if (!header || !secret) return false;
  let timestamp = "";
  const signatures: string[] = [];
  for (const part of header.split(",")) {
    const [k, v] = part.split("=", 2);
    if (k === "t") timestamp = v ?? "";
    else if (k === "v1" && v) signatures.push(v);
  }
  if (!/^\d+$/.test(timestamp) || signatures.length === 0) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${payload}`, "utf8").digest();
  return signatures.some((sig) => {
    if (!/^[0-9a-f]{64}$/.test(sig)) return false;
    return timingSafeEqual(expected, Buffer.from(sig, "hex"));
  });
}

// The parts of Stripe's objects billing reads.
export type StripePrice = { id: string; lookup_key: string | null; product: string; unit_amount: number | null };
export type StripeSubscription = {
  id: string;
  customer: string;
  status: string;
  cancel_at_period_end: boolean;
  cancel_at: number | null;
  current_period_end?: number;
  metadata: Record<string, string>;
  items: { data: Array<{ id: string; current_period_end?: number; price: StripePrice }> };
};
export type StripeCheckoutSession = {
  id: string;
  url: string | null;
  client_reference_id: string | null;
  customer: string | null;
  status: string | null;
  subscription: string | StripeSubscription | null;
};
