import { NextResponse, type NextRequest } from "next/server";
import { checkBasicAuth } from "@/lib/basic-auth";

export const config = {
  matcher: "/admin/:path*",
};

export function middleware(request: NextRequest): NextResponse {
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
