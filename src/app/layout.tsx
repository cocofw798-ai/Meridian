import type { Metadata, Viewport } from "next";
import { Archivo, Geist, Geist_Mono } from "next/font/google";
import { Intro } from "@/components/intro";
import { INTRO_BOOT_SCRIPT } from "@/lib/intro";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
// Wide, heavy headlines (variable weight and width).
const display = Archivo({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap", preload: false });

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
  appleWebApp: { capable: true, title: "Meridian", statusBarStyle: "default" },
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
  themeColor: "#f3f1ea",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`h-full antialiased ${sans.variable} ${display.variable} ${mono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full">
        <Intro />
        {children}
      </body>
    </html>
  );
}
