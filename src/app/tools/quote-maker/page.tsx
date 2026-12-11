import type { Metadata } from "next";
import { ToolPage } from "@/components/tools/tool-page";

export const metadata: Metadata = {
  title: "Free quote maker: no sign-up, download as PDF",
  description: "Make a professional quote (estimate) in your browser and download it as a PDF. Free, no account needed, nothing is uploaded. VAT per line, any currency.",
  alternates: { canonical: "/tools/quote-maker" },
  openGraph: { title: "Free quote maker", description: "Make a quote and download it as a PDF. Free, no sign-up.", images: ["/og.png"] },
};

export default function QuoteMakerPage() {
  return (
    <ToolPage
      kind="quote"
      heading="Free quote maker"
      intro="Make a clear quote on your phone, with a price per line and VAT, and download it as a PDF. No account, no watermark, and nothing you type leaves your device."
      steps={[
        { title: "Fill it in", body: "Your details, your customer, the work and the prices. The total adds up as you type." },
        { title: "Download the PDF", body: "Tap Download PDF and choose “Save as PDF”. Send it by email or WhatsApp." },
        { title: "Won the job?", body: "Open the invoice maker: your business details are one tap away, or let Meridian turn the quote into the invoice." },
      ]}
    />
  );
}
