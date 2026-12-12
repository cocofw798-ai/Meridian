import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { TWO_STEP_PATH } from "@/lib/two-step";

/** Routes reachable without signing in. Everything else requires a session. */
const PUBLIC_PATHS = ["/", "/demo", "/login", "/register", "/forgot-password", "/check-email", "/auth/confirm", "/manifest.webmanifest", "/terms", "/privacy", "/start", "/offline", "/sw.js", "/templates", "/nl/templates", "/de/templates", "/fr/templates", "/es/templates", "/sitemap.xml", "/robots.txt", "/api/stripe/webhook"];

/** Path prefixes reachable without signing in (public forms, documents and the demo). */
const PUBLIC_PREFIXES = ["/f/", "/q/", "/i/", "/b/", "/c/", "/photo/", "/demo/", "/r/", "/tools/", "/templates/", "/nl/templates/", "/de/templates/", "/fr/templates/", "/es/templates/", "/api/cron/"];

/** Design previews with made-up data; they exist only in local development. */
const DEV_PREFIX = "/dev/";

function isPublic(pathname: string) {
  if (process.env.NODE_ENV !== "production" && pathname.startsWith(DEV_PREFIX)) return true;
  return PUBLIC_PATHS.includes(pathname) || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));
}

/**
 * Refreshes the Supabase session cookie on every request and redirects
 * signed-out visitors away from protected routes. This is a convenience
 * layer only: every page and action checks the user again, and the database
 * enforces access with RLS regardless.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
        },
      },
    },
  );

  // Do not run code between createServerClient and getClaims(): it is what
  // refreshes an expiring session.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  const { pathname, search } = request.nextUrl;

  if (!signedIn && !isPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", pathname + search);
    return redirectWithCookies(url, response);
  }

  // 2-step login: someone who turned it on but hasn't typed the code yet in
  // this session goes to the code screen. (The database enforces the same
  // thing; this just sends them to the right place.)
  if (signedIn && data?.claims?.aal === "aal1" && !isPublic(pathname) && pathname !== TWO_STEP_PATH) {
    const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (level?.nextLevel === "aal2") {
      const url = request.nextUrl.clone();
      url.pathname = TWO_STEP_PATH;
      url.search = "";
      url.searchParams.set("next", pathname + search);
      return redirectWithCookies(url, response);
    }
  }

  if (signedIn && (pathname === "/login" || pathname === "/register")) {
    const url = request.nextUrl.clone();
    url.pathname = "/organizations";
    url.search = "";
    return redirectWithCookies(url, response);
  }

  return response;
}

function redirectWithCookies(url: URL, from: NextResponse) {
  const redirect = NextResponse.redirect(url);
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie);
  from.headers.forEach((value, key) => {
    if (key.toLowerCase() !== "location") redirect.headers.set(key, value);
  });
  return redirect;
}
