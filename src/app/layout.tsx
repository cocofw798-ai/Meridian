import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { Intro } from "@/components/intro";
import { Spotlight } from "@/components/spotlight";
import { INTRO_BOOT_SCRIPT } from "@/lib/intro";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";
import { GOOGLE_SITE_VERIFICATION } from "@/lib/search-console";
import { OPERATOR, CONTACT_EMAIL } from "@/components/site-footer";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", variable: "--font-serif", display: "swap", preload: false });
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
  ...(GOOGLE_SITE_VERIFICATION ? { verification: { google: GOOGLE_SITE_VERIFICATION } } : {}),
};

/** Tells search engines what Meridian is and who makes it. No ratings or reviews: we have none yet. */
const STRUCTURED_DATA = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${SITE_URL}/#org`, name: OPERATOR, email: CONTACT_EMAIL, url: SITE_URL },
    {
      "@type": "SoftwareApplication",
      name: "Meridian",
      url: SITE_URL,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web, Android, iOS",
      description: DESCRIPTION,
      publisher: { "@id": `${SITE_URL}/#org` },
      offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
    },
  ],
}).replace(/</g, "\\u003c");

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0e0c1f",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`h-full antialiased ${sans.variable} ${serif.variable} ${mono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT_SCRIPT + THEME_BOOT_SCRIPT }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: STRUCTURED_DATA }} />
      </head>
      <body className="min-h-full">
        <Intro />
        <Spotlight />
        {children}
      </body>
    </html>
  );
}
