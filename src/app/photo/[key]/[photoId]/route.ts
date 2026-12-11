import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { imageResponse } from "@/modules/photos/queries";

/** A photo on a sent quote or invoice, for whoever has its link. */
export async function GET(_request: Request, ctx: RouteContext<"/photo/[key]/[photoId]">) {
  const { key, photoId } = await ctx.params;
  if (!/^[0-9a-f]{32}$/.test(key) || !z.uuid().safeParse(photoId).success) return new Response("Not found", { status: 404 });
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_public_photo", { p_key: key, p_photo: photoId });
  return imageResponse(data, "private, max-age=3600");
}
