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
});
