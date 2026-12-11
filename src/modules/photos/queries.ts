import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type DocumentPhoto = { id: string; caption: string | null };

const NOT_READY = new Set(["42P01", "42703", "PGRST205", "PGRST204"]);

/** Photos on a quote or invoice, in order, without the images. `ready` is false until the migration has run. */
export async function listDocumentPhotos(
  orgId: string,
  doc: { quoteId: string } | { invoiceId: string } | { jobId: string },
): Promise<{ ready: boolean; photos: DocumentPhoto[] }> {
  const supabase = await createClient();
  let query = supabase.from("document_photos").select("id, caption").eq("organization_id", orgId);
  query = "quoteId" in doc ? query.eq("quote_id", doc.quoteId) : "invoiceId" in doc ? query.eq("invoice_id", doc.invoiceId) : query.eq("job_id", doc.jobId);
  const { data, error } = await query.order("position").order("created_at");
  if (error && NOT_READY.has(error.code)) return { ready: false, photos: [] };
  if (error) return { ready: true, photos: [] };
  return { ready: true, photos: data };
}

const publicPhotosSchema = z.array(z.object({ id: z.uuid(), caption: z.string().nullable() }));

/** Photos the customer sees on a sent quote or invoice, by its link. Empty before the migration. */
export async function getPublicPhotos(key: string): Promise<DocumentPhoto[]> {
  if (!/^[0-9a-f]{32}$/.test(key)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_photos", { p_key: key });
  if (error) return [];
  return publicPhotosSchema.catch([]).parse(data);
}

/** Turns a stored data URL into an image response. */
export function imageResponse(dataUrl: string | null | undefined, cacheControl: string): Response {
  const match = dataUrl?.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(match[2], "base64"), {
    headers: {
      "Content-Type": match[1],
      "Cache-Control": cacheControl,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
