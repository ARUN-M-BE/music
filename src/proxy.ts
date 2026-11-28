import { NextRequest, NextResponse } from "next/server";

/**
 * Request proxy (Next 16):
 *  1. Strict security headers (CSP, HSTS, nosniff, frame-ancestors, ...)
 *  2. Server-side gate for /admin via the external API session endpoint
 */

const ADMIN_PATH = /^\/admin(?:\/|$)/;

/**
 * Files that must never be reachable over HTTP even if a misconfigured
 * static server or proxy would otherwise serve them from the project root.
 */
const BLOCKED_PATH =
  /^\/(?:\.env.*|\.git.*|\.github.*|\.next.*|\.open-next.*|\.wrangler.*|package\.json|package-lock\.json|wrangler\.jsonc|next\.config\.[cm]?[jt]s|open-next\.config\.ts|tsconfig\.json|docker-compose\.yml|vercel\.json|git\.txt|LESSONS\.md)$/i;

function getApiOrigin(): string | null {
  const raw = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

function buildCsp(isDev: boolean): string {
  const scriptSrc = isDev
    ? `'self' 'unsafe-inline' 'unsafe-eval' https://*.clerk.accounts.dev https://*.clerk.com https://challenges.cloudflare.com`
    : `'self' 'unsafe-inline' https://*.clerk.accounts.dev https://*.clerk.com https://challenges.cloudflare.com`;

  const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");
  const configuredOrigin = getApiOrigin();
  const connectSources = [
    "connect-src 'self'",
    "https://api.arun-m.in",
    "https://api-dev.arun-m.in",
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
  const reportUri = apiBase
    ? `${apiBase}/api/security/csp-report`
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

function applySecurityHeaders(response: NextResponse, isDev: boolean) {
  response.headers.set("Content-Security-Policy", buildCsp(isDev));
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

  if (BLOCKED_PATH.test(pathname)) {
    const notFoundResponse = NextResponse.json(
      { success: false, message: "Not found", code: "not_found" },
      { status: 404 }
    );
    applySecurityHeaders(notFoundResponse, isDev);
    return notFoundResponse;
  }

  if (!isDev) {
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    if (forwardedProto === "http") {
      const secureUrl = new URL(request.url);
      secureUrl.protocol = "https:";
      const redirect = NextResponse.redirect(secureUrl, 308);
      applySecurityHeaders(redirect, isDev);
      return redirect;
    }
  }

  // Admin route gate: forward incoming Cookie header to API session endpoint
  if (ADMIN_PATH.test(pathname)) {
    const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");
    let isPrivileged = false;

    if (apiBase) {
      const cookieHeader = request.headers.get("cookie") ?? "";
      if (cookieHeader) {
        try {
          const sessionRes = await fetch(`${apiBase}/api/auth/session`, {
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
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|css|js|map|woff|woff2|ttf|otf)$).*)",
  ],
};
