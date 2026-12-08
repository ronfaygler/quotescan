import { NextResponse, type NextRequest } from "next/server";
import { checkBasicAuth } from "@/lib/basic-auth";

export const config = {
  matcher: ["/admin/:path*", "/", "/survey/:path*"],
};

const VISITOR_ID_COOKIE = "visitor_id";
const VISITOR_ID_HEADER = "x-visitor-id";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

// Report-only for now: this lets us confirm (via browser console / CSP
// reports) that nothing — in particular the Google Places address
// autocomplete — breaks under this policy before switching it to the
// enforcing `Content-Security-Policy` header.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://maps.googleapis.com https://challenges.cloudflare.com",
  "connect-src 'self' https://maps.googleapis.com https://places.googleapis.com https://challenges.cloudflare.com",
  "img-src 'self' data: https://maps.gstatic.com https://maps.googleapis.com",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "frame-src https://challenges.cloudflare.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()"
  );
  response.headers.set(
    "Content-Security-Policy-Report-Only",
    CONTENT_SECURITY_POLICY
  );
  return response;
}

export async function middleware(request: NextRequest): Promise<NextResponse> {
  if (request.nextUrl.pathname.startsWith("/admin")) {
    const authorized = await checkBasicAuth(
      request.headers.get("authorization"),
      process.env.ADMIN_USER ?? "",
      process.env.ADMIN_PASSWORD ?? ""
    );

    if (!authorized) {
      return applySecurityHeaders(
        new NextResponse("Authentication required", {
          status: 401,
          headers: { "WWW-Authenticate": "Basic" },
        })
      );
    }

    return applySecurityHeaders(NextResponse.next());
  }

  const visitorId =
    request.cookies.get(VISITOR_ID_COOKIE)?.value ?? crypto.randomUUID();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(VISITOR_ID_HEADER, visitorId);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.cookies.set(VISITOR_ID_COOKIE, visitorId, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: ONE_YEAR_SECONDS,
  });

  return applySecurityHeaders(response);
}
