import { describe, expect, it } from "vitest";
import { checkBasicAuth } from "./basic-auth";

function encode(user: string, password: string): string {
  return `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`;
}

describe("checkBasicAuth", () => {
  it("accepts the correct username and password", () => {
    expect(
      checkBasicAuth(encode("admin", "secret"), "admin", "secret")
    ).toBe(true);
  });

  it("rejects the wrong password", () => {
    expect(
      checkBasicAuth(encode("admin", "wrong"), "admin", "secret")
    ).toBe(false);
  });

  it("rejects the wrong username", () => {
    expect(
      checkBasicAuth(encode("someone", "secret"), "admin", "secret")
    ).toBe(false);
  });

  it("rejects a missing header", () => {
    expect(checkBasicAuth(null, "admin", "secret")).toBe(false);
  });

  it("rejects a non-Basic header", () => {
    expect(checkBasicAuth("Bearer abc123", "admin", "secret")).toBe(false);
  });

  it("rejects malformed base64", () => {
    expect(checkBasicAuth("Basic not-valid-base64!!", "admin", "secret")).toBe(
      false
    );
  });
});
