import type { Metadata } from "next";
import { ToolPage } from "@/components/tools/tool-page";

export const metadata: Metadata = {
  title: "Free receipt maker: no sign-up, download as PDF",
  description: "Make a receipt for a payment you received and download it as a PDF. Free, no account needed, nothing is uploaded. VAT per line, any currency.",
  alternates: { canonical: "/tools/receipt-maker" },
  openGraph: { title: "Free receipt maker", description: "Make a receipt and download it as a PDF. Free, no sign-up.", images: ["/og.png"] },
};

export default function ReceiptMakerPage() {
  return (
    <ToolPage
      kind="receipt"
      heading="Free receipt maker"
      intro="Got paid in cash or by card? Make a proper receipt on your phone and download it as a PDF. No account, and nothing you type leaves your device."
      steps={[
        { title: "Fill it in", body: "Who paid, what for, and how much. VAT adds up per line." },
        { title: "Download the PDF", body: "Tap Download PDF and choose “Save as PDF”, then send it to your customer." },
        { title: "Keep a copy", body: "Save the PDF for your own records too. The receipt number counts up each time." },
      ]}
    />
  );
}
