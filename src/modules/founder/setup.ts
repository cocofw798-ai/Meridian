import "server-only";
import { adminConfigured } from "@/lib/supabase/admin";
import { stripeConfigured } from "@/lib/stripe";
import { emailConfigured, smsConfigured } from "@/modules/sending/providers";

export type SetupItem = { name: string; on: boolean; unlocks: string; needs: string };

/**
 * Which optional parts of Meridian are switched on, from the settings in
 * Vercel. Names only: no value is ever read out here.
 */
export function founderSetup(): SetupItem[] {
  const admin = adminConfigured();
  return [
    {
      name: "Server key",
      on: admin,
      unlocks: "Phone notifications, automatic reminders and recording payments",
      needs: "SUPABASE_SECRET_KEY",
    },
    {
      name: "Email sending",
      on: emailConfigured(),
      unlocks: "Email quotes and invoices from the app, and email reminders",
      needs: "RESEND_API_KEY and EMAIL_FROM",
    },
    {
      name: "Text messages",
      on: smsConfigured(),
      unlocks: "Text quotes, invoices and reminders to customers",
      needs: "TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM",
    },
    {
      name: "Daily reminders",
      on: Boolean(process.env.CRON_SECRET) && admin && (emailConfigured() || smsConfigured()),
      unlocks: "Automatic reminders, once a day",
      needs: "CRON_SECRET, the server key, and email or text messages",
    },
    {
      name: "Paid plans",
      on: stripeConfigured() && admin,
      unlocks: "Pro and Team subscriptions",
      needs: "STRIPE_SECRET_KEY and the server key",
    },
  ];
}
