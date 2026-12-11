import type { Metadata } from "next";
import { PublicFrame } from "@/components/tools/public-frame";
import { TemplateList } from "@/components/tools/template-views";
import { TEMPLATE_WORDS, templateAlternates } from "@/modules/tools/trades-i18n";

const w = TEMPLATE_WORDS.en;

export const metadata: Metadata = {
  title: w.listMetaTitle,
  description: w.listMetaDescription,
  alternates: { canonical: "/templates", languages: templateAlternates() },
  openGraph: { title: "Free invoice templates", description: "Example invoices for every trade. Fill one in and download a PDF.", images: ["/og.png"] },
};

export default function TemplatesPage() {
  return (
    <PublicFrame>
      <TemplateList locale="en" />
    </PublicFrame>
  );
}
