import { NextResponse, type NextRequest } from "next/server";
import { checkBasicAuth } from "@/lib/basic-auth";

export const config = {
  matcher: ["/admin/:path*", "/", "/survey/:path*"],
};

const VISITOR_ID_COOKIE = "visitor_id";
const VISITOR_ID_HEADER = "x-visitor-id";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function middleware(request: NextRequest): NextResponse {
  if (request.nextUrl.pathname.startsWith("/admin")) {
    const authorized = checkBasicAuth(
      request.headers.get("authorization"),
      process.env.ADMIN_USER ?? "",
      process.env.ADMIN_PASSWORD ?? ""
    );

    if (!authorized) {
      return new NextResponse("Authentication required", {
        status: 401,
        headers: { "WWW-Authenticate": "Basic" },
      });
    }

    return NextResponse.next();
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

  return response;
}
