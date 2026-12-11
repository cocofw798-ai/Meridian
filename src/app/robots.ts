import type { MetadataRoute } from "next";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
).replace(/\/+$/, "");

/** Public pages may be listed; the app and customers' documents stay out. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/o/", "/api/", "/organizations", "/founder", "/community", "/messages", "/markets", "/welcome", "/q/", "/i/", "/f/", "/c/", "/r/", "/photo/", "/dev/", "/auth/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
