import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "./middleware";

describe("middleware", () => {
  const originalUser = process.env.ADMIN_USER;
  const originalPassword = process.env.ADMIN_PASSWORD;

  beforeEach(() => {
    process.env.ADMIN_USER = "admin";
    process.env.ADMIN_PASSWORD = "secret";
  });

  afterEach(() => {
    process.env.ADMIN_USER = originalUser;
    process.env.ADMIN_PASSWORD = originalPassword;
  });

  function requestTo(path: string, authorization?: string): NextRequest {
    const headers: Record<string, string> = {};
    if (authorization) headers.authorization = authorization;
    return new NextRequest(`https://example.com${path}`, { headers });
  }

  it("blocks /admin routes without valid credentials", async () => {
    const response = await middleware(requestTo("/admin/analytics"));

    expect(response.status).toBe(401);
    expect(response.headers.get("WWW-Authenticate")).toBe("Basic");
  });

  it("allows /admin routes with valid credentials", async () => {
    const encoded = Buffer.from("admin:secret").toString("base64");
    const response = await middleware(
      requestTo("/admin/analytics", `Basic ${encoded}`)
    );

    expect(response.status).toBe(200);
  });

  function requestToPublicPath(path: string, cookie?: string): NextRequest {
    const headers: Record<string, string> = {};
    if (cookie) headers.cookie = cookie;
    return new NextRequest(`https://example.com${path}`, { headers });
  }

  it("sets a visitor_id cookie and x-visitor-id request header on a new visit to /", async () => {
    const response = await middleware(requestToPublicPath("/"));

    expect(response.status).toBe(200);
    const setCookie = response.cookies.get("visitor_id")?.value;
    expect(setCookie).toBeTruthy();
    expect(response.headers.get("x-middleware-request-x-visitor-id")).toBe(
      setCookie
    );
  });

  it("reuses an existing visitor_id cookie instead of generating a new one", async () => {
    const response = await middleware(
      requestToPublicPath("/survey/joes-auto-repair", "visitor_id=existing-id")
    );

    expect(response.cookies.get("visitor_id")?.value).toBe("existing-id");
    expect(response.headers.get("x-middleware-request-x-visitor-id")).toBe(
      "existing-id"
    );
  });

  it("leaves /admin routes' existing auth behavior unchanged", async () => {
    const response = await middleware(requestTo("/admin/analytics"));

    expect(response.status).toBe(401);
    expect(response.cookies.get("visitor_id")).toBeUndefined();
  });

  it("blocks /admin routes even with matching empty credentials when ADMIN_USER/ADMIN_PASSWORD are unset", async () => {
    delete process.env.ADMIN_USER;
    delete process.env.ADMIN_PASSWORD;
    const encoded = Buffer.from(":").toString("base64");

    const response = await middleware(
      requestTo("/admin/analytics", `Basic ${encoded}`)
    );

    expect(response.status).toBe(401);
  });

  describe("security headers", () => {
    it("sets baseline security headers on a public-path response", async () => {
      const response = await middleware(requestToPublicPath("/"));

      expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(response.headers.get("Referrer-Policy")).toBe(
        "strict-origin-when-cross-origin"
      );
      expect(response.headers.get("X-Frame-Options")).toBe("DENY");
      expect(response.headers.get("Permissions-Policy")).toBeTruthy();
    });

    it("sets baseline security headers on the admin 401 response too", async () => {
      const response = await middleware(requestTo("/admin/analytics"));

      expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(response.headers.get("X-Frame-Options")).toBe("DENY");
    });

    it("ships the Content-Security-Policy as report-only for now", async () => {
      const response = await middleware(requestToPublicPath("/"));

      expect(response.headers.get("Content-Security-Policy")).toBeNull();
      const csp = response.headers.get("Content-Security-Policy-Report-Only");
      expect(csp).toBeTruthy();
      expect(csp).toContain("default-src 'self'");
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).toContain("maps.googleapis.com");
    });

    it("allows the Cloudflare Turnstile widget to load its script and frame", async () => {
      const response = await middleware(requestToPublicPath("/"));

      const csp = response.headers.get("Content-Security-Policy-Report-Only");
      expect(csp).toContain("https://challenges.cloudflare.com");
      expect(csp).toMatch(/frame-src[^;]*https:\/\/challenges\.cloudflare\.com/);
    });
  });
});
