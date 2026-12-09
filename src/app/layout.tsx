import type { Metadata, Viewport } from "next";
import { DM_Sans, Fraunces } from "next/font/google";
import "./globals.css";

const display = Fraunces({ subsets: ["latin"], axes: ["SOFT", "WONK", "opsz"], variable: "--font-fraunces", display: "swap" });
const body = DM_Sans({ subsets: ["latin"], variable: "--font-body", display: "swap" });

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
).replace(/\/+$/, "");

const DESCRIPTION = "Catch every lead, send professional quotes and get paid. Leads, quotes and invoices for small businesses, on your phone.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Meridian: turn inquiries into paid work", template: "%s · Meridian" },
  description: DESCRIPTION,
  applicationName: "Meridian",
  appleWebApp: { capable: true, title: "Meridian", statusBarStyle: "black-translucent" },
  openGraph: {
    type: "website",
    siteName: "Meridian",
    title: "Meridian: turn inquiries into paid work",
    description: DESCRIPTION,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Meridian: turn inquiries into paid work" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#16130f",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`h-full antialiased ${display.variable} ${body.variable}`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
