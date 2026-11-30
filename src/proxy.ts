import { NextRequest, NextResponse } from "next/server";

/**
 * Request proxy (Next 16):
 * Scoped strictly to `/admin/:path*` so static routes are served directly by
 * Cloudflare ASSETS with 0 ms Worker CPU time.
 */

const ADMIN_PATH = /^\/admin(?:\/|$)/;
const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");

function getApiOrigin(): string | null {
  if (!API_BASE) return null;
  try {
    return new URL(API_BASE).origin;
  } catch {
    return null;
  }
}

function buildCsp(isDev: boolean): string {
  const scriptSrc = isDev
    ? `'self' 'unsafe-inline' 'unsafe-eval' https://*.clerk.accounts.dev https://*.clerk.com https://challenges.cloudflare.com`
    : `'self' 'unsafe-inline' https://*.clerk.accounts.dev https://*.clerk.com https://challenges.cloudflare.com`;

  const configuredOrigin = getApiOrigin();
  const connectSources = [
    "connect-src 'self'",
    "https://api.arun-m.in",
    "https://api-dev.arun-m.in",
    "https://projectapi-lovat.vercel.app",
    ...(isDev ? ["http://localhost:4000"] : []),
    ...(configuredOrigin ? [configuredOrigin] : []),
    "https://*.clerk.accounts.dev",
    "wss://*.clerk.accounts.dev",
    "https://*.clerk.com",
    "https://clerk-telemetry.com",
    "https://img.clerk.com",
    "https://ik.imagekit.io",
    "https://api.imagekit.io",
  ];
  const uniqueConnectSources = Array.from(new Set(connectSources)).join(" ");
  const reportUri = API_BASE
    ? `${API_BASE}/api/security/csp-report`
    : "/api/security/csp-report";

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https:",
    "font-src 'self' data: https://fonts.gstatic.com",
    uniqueConnectSources,
    "frame-src 'self' https://accounts.google.com https://*.clerk.accounts.dev https://*.clerk.com https://challenges.cloudflare.com",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    ...(isDev ? [] : ["upgrade-insecure-requests", `report-uri ${reportUri}`]),
  ].join("; ");
}

// Precompute once at module load to minimize Worker CPU time per request.
const DEV_CSP = buildCsp(true);
const PROD_CSP = buildCsp(false);

function applySecurityHeaders(response: NextResponse, isDev: boolean) {
  response.headers.set("Content-Security-Policy", isDev ? DEV_CSP : PROD_CSP);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-DNS-Prefetch-Control", "off");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  response.headers.set("Cross-Origin-Resource-Policy", "same-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()"
  );
  if (!isDev) {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload"
    );
  }
}

export async function proxy(request: NextRequest) {
  const isDev = process.env.NODE_ENV !== "production";
  const { pathname } = request.nextUrl;

  if (ADMIN_PATH.test(pathname)) {
    let isPrivileged = false;

    if (API_BASE) {
      const cookieHeader = request.headers.get("cookie") ?? "";
      if (cookieHeader) {
        try {
          const sessionRes = await fetch(`${API_BASE}/api/auth/session`, {
            headers: {
              Accept: "application/json",
              Cookie: cookieHeader,
            },
            cache: "no-store",
            signal: AbortSignal.timeout(3000),
          });
          if (sessionRes.ok) {
            const payload = (await sessionRes.json()) as {
              user?: { role?: string };
            };
            const role = payload?.user?.role;
            isPrivileged = role === "admin" || role === "superadmin";
          }
        } catch {
          isPrivileged = false;
        }
      }
    }

    if (!isPrivileged) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      const redirect = NextResponse.redirect(loginUrl);
      applySecurityHeaders(redirect, isDev);
      return redirect;
    }
  }

  const response = NextResponse.next();
  applySecurityHeaders(response, isDev);
  return response;
}

export const config = {
  matcher: ["/admin/:path*"],
};
