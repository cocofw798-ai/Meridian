import { notFound } from "next/navigation";
import MarketsPage from "@/app/markets/page";

/** Local design preview of the Markets page (the real one needs sign-in). Never available in production. */
export default function MarketsPreview() {
  if (process.env.NODE_ENV === "production") notFound();
  return <MarketsPage />;
}
