"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { errorState, formValues, type ActionState } from "@/lib/action-state";
import { friendlyDbError } from "@/lib/db-errors";
import { parseMoney, parsePercentToBp } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

const text = z.object({
  organizationId: z.uuid(),
  name: z.string().trim().min(1, "Name the item or service.").max(200),
  unitPrice: z.string().trim().min(1, "Enter a price.").max(30),
  taxRate: z.string().trim().max(10),
});

export async function addCatalogItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "name", "unitPrice", "taxRate"]);
  const parsed = text.safeParse(values);
  if (!parsed.success) {
    return errorState("Please fix the highlighted fields.", { fieldErrors: z.flattenError(parsed.error).fieldErrors, values });
  }

  const supabase = await createClient();
  const { data: org } = await supabase.from("organizations").select("currency_code").eq("id", parsed.data.organizationId).maybeSingle();
  if (!org) return errorState("Invalid organization.");

  const price = parseMoney(parsed.data.unitPrice, org.currency_code);
  const tax = parsePercentToBp(parsed.data.taxRate);
  const fieldErrors: Record<string, string[]> = {};
  if (price === null) fieldErrors.unitPrice = ["Enter an amount, like 120 or 99.50."];
  if (tax === null) fieldErrors.taxRate = ["Use a percentage from 0 to 100."];
  if (price === null || tax === null) return errorState("Please fix the highlighted fields.", { fieldErrors, values });

  const { error } = await supabase.from("catalog_items").insert({
    organization_id: parsed.data.organizationId,
    name: parsed.data.name,
    unit_price_minor: price,
    tax_rate_bp: tax,
  });
  if (error) return errorState(friendlyDbError(error), { values });

  refresh();
  return { status: "success", values: { taxRate: values.taxRate ?? "" } };
}

export async function deleteCatalogItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const values = formValues(formData, ["organizationId", "itemId"]);
  const ids = z.object({ organizationId: z.uuid(), itemId: z.uuid() }).safeParse(values);
  if (!ids.success) return errorState("Invalid request.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("catalog_items")
    .delete()
    .eq("organization_id", ids.data.organizationId)
    .eq("id", ids.data.itemId)
    .select("id");
  if (error) return errorState(friendlyDbError(error));
  if (!data?.length) return errorState("You don't have permission to do that.");

  refresh();
  return { status: "success" };
}
