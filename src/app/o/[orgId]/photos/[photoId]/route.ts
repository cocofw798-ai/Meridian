import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { imageResponse } from "@/modules/photos/queries";

/** A photo on one of the business's quotes or invoices, for its members (row-level security decides). */
export async function GET(_request: Request, ctx: RouteContext<"/o/[orgId]/photos/[photoId]">) {
  const { orgId, photoId } = await ctx.params;
  if (!z.uuid().safeParse(orgId).success || !z.uuid().safeParse(photoId).success) return new Response("Not found", { status: 404 });
  if (!(await getCurrentUser())) return new Response("Sign in first", { status: 401 });
  const supabase = await createClient();
  const { data } = await supabase.from("document_photos").select("image").eq("organization_id", orgId).eq("id", photoId).maybeSingle();
  return imageResponse(data?.image, "private, max-age=3600");
}
