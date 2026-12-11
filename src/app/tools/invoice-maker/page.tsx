import type { Metadata } from "next";
import { ToolPage } from "@/components/tools/tool-page";

export const metadata: Metadata = {
  title: "Free invoice maker: no sign-up, download as PDF",
  description: "Make a professional invoice in your browser and download it as a PDF. Free, no account needed, and nothing is uploaded. VAT per line, any currency.",
  alternates: { canonical: "/tools/invoice-maker" },
  openGraph: { title: "Free invoice maker", description: "Make an invoice and download it as a PDF. Free, no sign-up.", images: ["/og.png"] },
};

export default function InvoiceMakerPage() {
  return (
    <ToolPage
      kind="invoice"
      heading="Free invoice maker"
      intro="Make a clean invoice on your phone and download it as a PDF. No account, no watermark, and nothing you type leaves your device."
      steps={[
        { title: "Fill it in", body: "Your details, your customer, and a line for each thing you did. Totals and VAT add up as you type." },
        { title: "Download the PDF", body: "Tap Download PDF and choose “Save as PDF”. Send it by email or WhatsApp like any file." },
        { title: "Next time, it remembers", body: "Your business details stay on this device, and “Next invoice” counts the number up for you." },
      ]}
    />
  );
}
