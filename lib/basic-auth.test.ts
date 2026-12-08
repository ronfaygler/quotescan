import { describe, expect, it } from "vitest";
import { checkBasicAuth } from "./basic-auth";

function encode(user: string, password: string): string {
  return `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`;
}

describe("checkBasicAuth", () => {
  it("accepts the correct username and password", async () => {
    expect(
      await checkBasicAuth(encode("admin", "secret"), "admin", "secret")
    ).toBe(true);
  });

  it("rejects the wrong password", async () => {
    expect(
      await checkBasicAuth(encode("admin", "wrong"), "admin", "secret")
    ).toBe(false);
  });

  it("rejects the wrong username", async () => {
    expect(
      await checkBasicAuth(encode("someone", "secret"), "admin", "secret")
    ).toBe(false);
  });

  it("rejects a missing header", async () => {
    expect(await checkBasicAuth(null, "admin", "secret")).toBe(false);
  });

  it("rejects a non-Basic header", async () => {
    expect(await checkBasicAuth("Bearer abc123", "admin", "secret")).toBe(false);
  });

  it("rejects malformed base64", async () => {
    expect(
      await checkBasicAuth("Basic not-valid-base64!!", "admin", "secret")
    ).toBe(false);
  });

  it("rejects empty credentials when expected username/password are also empty", async () => {
    // If ADMIN_USER/ADMIN_PASSWORD are unset in production, callers must not
    // pass empty strings through to this function — but as a defense in
    // depth, matching on two empty strings should still be rejected here.
    expect(await checkBasicAuth(encode("", ""), "", "")).toBe(false);
  });
});
