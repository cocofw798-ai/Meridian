import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PublicFrame } from "@/components/tools/public-frame";
import { TemplateList } from "@/components/tools/template-views";
import { TEMPLATE_LOCALES, TEMPLATE_WORDS, isTemplateLocale, templateAlternates, templatePath } from "@/modules/tools/trades-i18n";

export function generateStaticParams() {
  return TEMPLATE_LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/templates">): Promise<Metadata> {
  const { lang } = await params;
  if (!isTemplateLocale(lang)) return {};
  const w = TEMPLATE_WORDS[lang];
  return {
    title: w.listMetaTitle,
    description: w.listMetaDescription,
    alternates: { canonical: templatePath(lang), languages: templateAlternates() },
    openGraph: { title: w.listMetaTitle, description: w.listMetaDescription, images: ["/og.png"], locale: lang },
  };
}

export default function LocalTemplatesPage(props: PageProps<"/[lang]/templates">) {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <List {...props} />
    </Suspense>
  );
}

async function List({ params }: PageProps<"/[lang]/templates">) {
  const { lang } = await params;
  if (!isTemplateLocale(lang)) notFound();
  return (
    <PublicFrame locale={lang}>
      <TemplateList locale={lang} />
    </PublicFrame>
  );
}
