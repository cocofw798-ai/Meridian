import type { Database } from "@/lib/database.types";

/** Convenience aliases over the generated database types. */
export type OrgRole = Database["public"]["Enums"]["org_role"];
export type LeadStatus = Database["public"]["Enums"]["lead_status"];
export type LeadSource = Database["public"]["Enums"]["lead_source"];
export type QuoteStatus = Database["public"]["Enums"]["quote_status"];
export type InvoiceStatus = Database["public"]["Enums"]["invoice_status"];
