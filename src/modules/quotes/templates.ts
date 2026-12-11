import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const templateItemSchema = z.object({
  description: z.string().min(1).max(500),
  quantity: z.coerce.number().positive().max(1000000),
  unit_price_minor: z.number().int().min(0).max(10000000000),
  tax_rate_bp: z.number().int().min(0).max(10000),
  package: z.number().int().min(1).max(3).nullish().transform((v) => v ?? null),
  optional: z.boolean().nullish().transform((v) => v ?? false),
});

export type TemplateItem = z.infer<typeof templateItemSchema>;

export type QuoteTemplate = {
  id: string;
  name: string;
  title: string;
  notes: string | null;
  packageNames: string[] | null;
  recommendedPackage: number | null;
  depositPercent: number | null;
  items: TemplateItem[];
  updatedAt: string;
};

const NOT_READY = new Set(["42P01", "42703", "PGRST205", "PGRST204"]);

/** The business's quote templates by name. `ready` is false until the migration has run. */
export async function listQuoteTemplates(orgId: string): Promise<{ ready: boolean; templates: QuoteTemplate[] }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quote_templates")
    .select("id, name, title, notes, package_names, recommended_package, deposit_percent, items, updated_at")
    .eq("organization_id", orgId)
    .order("name")
    .limit(50);
  if (error && NOT_READY.has(error.code)) return { ready: false, templates: [] };
  if (error) throw new Error("Could not load templates");
  return {
    ready: true,
    templates: data.map((t) => ({
      id: t.id,
      name: t.name,
      title: t.title,
      notes: t.notes,
      packageNames: t.package_names,
      recommendedPackage: t.recommended_package,
      depositPercent: t.deposit_percent,
      items: z.array(templateItemSchema).catch([]).parse(t.items),
      updatedAt: t.updated_at,
    })),
  };
}

/** What a template's quote comes to: the recommended option, without extras. */
export function templateTotalMinor(t: Pick<QuoteTemplate, "items" | "packageNames" | "recommendedPackage">): number {
  const pkg = t.recommendedPackage ?? 1;
  return t.items
    .filter((i) => !i.optional && (!t.packageNames || i.package === null || i.package === pkg))
    .reduce((sum, i) => {
      const sub = Math.round(i.quantity * i.unit_price_minor);
      return sum + sub + Math.round((sub * i.tax_rate_bp) / 10000);
    }, 0);
}
