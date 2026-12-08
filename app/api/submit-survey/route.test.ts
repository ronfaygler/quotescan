import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SurveyPayload } from "@/lib/survey-types";
import { TERMS_VERSION } from "@/lib/terms-of-service";

const sendMock = vi.fn();
const recordLeadMock = vi.fn();
const verifyTurnstileMock = vi.fn();
const checkSubmitRateLimitMock = vi.fn();

vi.mock("resend", () => ({
  Resend: vi.fn().mockImplementation(function Resend(this: {
    emails: { send: typeof sendMock };
  }) {
    this.emails = { send: sendMock };
  }),
}));

vi.mock("@/lib/google-sheets", () => ({
  recordLead: recordLeadMock,
}));

vi.mock("@/lib/turnstile", () => ({
  verifyTurnstileToken: verifyTurnstileMock,
}));

vi.mock("@/lib/submit-rate-limit", () => ({
  checkSubmitRateLimit: checkSubmitRateLimitMock,
}));

const validPayload: SurveyPayload & { turnstileToken: string } = {
  businessId: "test-business",
  turnstileToken: "valid-token",
  primaryDriver: {
    firstName: "Jane",
    lastName: "Doe",
    address: "123 Main St",
    email: "jane@example.com",
    phone: "(555) 123-4567",
  },
  acceptedTerms: true,
  termsVersion: TERMS_VERSION,
  referralFriendName: "",
  drivers: [
    {
      fullName: "",
      relationship: "",
      dateOfBirth: "1990-01-01",
      licenseNumber: "D123",
      licenseState: "California",
      yearsLicensed: "5+",
    },
  ],
  vehicles: [
    { vin: "1HGCM82633A004352", year: "2003", make: "HONDA", model: "Accord", coverage: "Basic" },
  ],
};

function makeRequest(body: unknown) {
  return new Request("http://localhost/api/submit-survey", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/submit-survey", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    sendMock.mockReset();
    sendMock.mockResolvedValue({ data: { id: "email_123" }, error: null });
    recordLeadMock.mockReset();
    recordLeadMock.mockResolvedValue(undefined);
    verifyTurnstileMock.mockReset();
    verifyTurnstileMock.mockResolvedValue(true);
    checkSubmitRateLimitMock.mockReset();
    checkSubmitRateLimitMock.mockResolvedValue(true);
    process.env.RESEND_API_KEY = "test-api-key";
    process.env.LEAD_DESTINATION_EMAIL = "dest@example.com";
    process.env.TURNSTILE_SECRET_KEY = "test-turnstile-secret";
    delete process.env.RESEND_FROM_EMAIL;
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("returns 400 for a malformed JSON body instead of throwing", async () => {
    const { POST } = await import("./route");
    const badRequest = new Request("http://localhost/api/submit-survey", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not valid json",
    });

    const res = await POST(badRequest);

    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json).toEqual({ error: "Invalid submission" });
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("returns 400 for a payload missing required fields", async () => {
    const { POST } = await import("./route");

    const res = await POST(makeRequest({ businessId: "test-business" }));

    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json).toEqual({ error: "Invalid submission" });
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("returns 400 when the body is not an object", async () => {
    const { POST } = await import("./route");

    const res = await POST(makeRequest("just a string"));

    expect(res.status).toBe(400);
  });

  it("returns 400 when the body is null", async () => {
    const { POST } = await import("./route");

    const res = await POST(makeRequest(null));

    expect(res.status).toBe(400);
  });

  it("returns 400 when drivers or vehicles are not arrays", async () => {
    const { POST } = await import("./route");

    const res = await POST(
      makeRequest({ ...validPayload, drivers: "not-an-array" })
    );

    expect(res.status).toBe(400);
  });

  it("returns 400 when the terms of use were not accepted", async () => {
    const { POST } = await import("./route");

    const res = await POST(
      makeRequest({ ...validPayload, acceptedTerms: false })
    );

    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json).toEqual({ error: "Terms of use must be accepted" });
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("returns 400 when acceptedTerms is missing", async () => {
    const { POST } = await import("./route");
    const { acceptedTerms, ...rest } = validPayload;

    const res = await POST(makeRequest(rest));

    expect(res.status).toBe(400);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("returns 429 and sends nothing when the submitter is rate limited", async () => {
    checkSubmitRateLimitMock.mockResolvedValue(false);
    const { POST } = await import("./route");

    const res = await POST(makeRequest(validPayload));

    expect(res.status).toBe(429);
    expect(sendMock).not.toHaveBeenCalled();
    expect(recordLeadMock).not.toHaveBeenCalled();
    expect(verifyTurnstileMock).not.toHaveBeenCalled();
  });

  it("rate limits by the cf-connecting-ip header when present", async () => {
    const { POST } = await import("./route");
    const request = new Request("http://localhost/api/submit-survey", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": "203.0.113.5",
      },
      body: JSON.stringify(validPayload),
    });

    await POST(request);

    expect(checkSubmitRateLimitMock).toHaveBeenCalledWith("203.0.113.5");
  });

  it("returns 400 when turnstileToken is missing, before calling Resend", async () => {
    const { POST } = await import("./route");
    const { turnstileToken, ...rest } = validPayload;

    const res = await POST(makeRequest(rest));

    expect(res.status).toBe(400);
    expect(sendMock).not.toHaveBeenCalled();
    expect(verifyTurnstileMock).not.toHaveBeenCalled();
  });

  it("returns 400 when Turnstile verification fails, before calling Resend", async () => {
    verifyTurnstileMock.mockResolvedValue(false);
    const { POST } = await import("./route");

    const res = await POST(makeRequest(validPayload));

    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json).toEqual({ error: "Verification failed" });
    expect(sendMock).not.toHaveBeenCalled();
    expect(recordLeadMock).not.toHaveBeenCalled();
  });

  it("verifies the Turnstile token and proceeds when it's valid", async () => {
    const { POST } = await import("./route");

    const res = await POST(makeRequest(validPayload));

    expect(res.status).toBe(200);
    expect(verifyTurnstileMock).toHaveBeenCalledWith(
      "valid-token",
      "test-turnstile-secret"
    );
    expect(sendMock).toHaveBeenCalledTimes(1);
  });

  it("returns 500 when TURNSTILE_SECRET_KEY is missing", async () => {
    delete process.env.TURNSTILE_SECRET_KEY;
    const { POST } = await import("./route");

    const res = await POST(makeRequest(validPayload));

    expect(res.status).toBe(500);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("returns 500 when RESEND_API_KEY is missing", async () => {
    delete process.env.RESEND_API_KEY;
    const { POST } = await import("./route");

    const res = await POST(makeRequest(validPayload));

    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json).toEqual({ error: "Server not configured" });
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("returns 500 when LEAD_DESTINATION_EMAIL is missing", async () => {
    delete process.env.LEAD_DESTINATION_EMAIL;
    const { POST } = await import("./route");

    const res = await POST(makeRequest(validPayload));

    expect(res.status).toBe(500);
  });

  it("sends an email with the resolved business name for a known business", async () => {
    const { POST } = await import("./route");

    const res = await POST(makeRequest(validPayload));

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ ok: true });
    expect(sendMock).toHaveBeenCalledTimes(1);
    const call = sendMock.mock.calls[0][0];
    expect(call.to).toBe("dest@example.com");
    expect(call.subject).toBe("New lead: Jane Doe (Test Business)");
    expect(call.text).toContain("New lead referred by: Test Business");
  });

  it("strips CR/LF from an unknown businessId before building the email subject", async () => {
    const { POST } = await import("./route");

    await POST(
      makeRequest({
        ...validPayload,
        businessId: "evil\r\nBcc: attacker@evil.com",
      })
    );

    const call = sendMock.mock.calls[0][0];
    expect(call.subject).not.toMatch(/[\r\n]/);
  });

  it("falls back to the raw businessId in the subject when the business is unknown", async () => {
    const { POST } = await import("./route");

    const res = await POST(
      makeRequest({ ...validPayload, businessId: "unknown-slug" })
    );

    expect(res.status).toBe(200);
    const call = sendMock.mock.calls[0][0];
    expect(call.subject).toBe("New lead: Jane Doe (unknown-slug)");
  });

  it("uses the default from-address when RESEND_FROM_EMAIL is not set", async () => {
    const { POST } = await import("./route");

    await POST(makeRequest(validPayload));

    const call = sendMock.mock.calls[0][0];
    expect(call.from).toBe("QuoteScan <onboarding@resend.dev>");
  });

  it("uses RESEND_FROM_EMAIL when it is set", async () => {
    process.env.RESEND_FROM_EMAIL = "Custom <custom@example.com>";
    const { POST } = await import("./route");

    await POST(makeRequest(validPayload));

    const call = sendMock.mock.calls[0][0];
    expect(call.from).toBe("Custom <custom@example.com>");
  });

  it("returns 502 when Resend returns an error", async () => {
    sendMock.mockResolvedValue({
      data: null,
      error: { name: "validation_error", message: "bad request" },
    });
    const { POST } = await import("./route");

    const res = await POST(makeRequest(validPayload));

    expect(res.status).toBe(502);
    const json = await res.json();
    expect(json).toEqual({ error: "Failed to send email" });
    expect(recordLeadMock).not.toHaveBeenCalled();
  });

  it("records the lead in the Google Sheet after a successful email send", async () => {
    const { POST } = await import("./route");

    const res = await POST(makeRequest(validPayload));

    expect(res.status).toBe(200);
    expect(recordLeadMock).toHaveBeenCalledTimes(1);
    expect(recordLeadMock).toHaveBeenCalledWith({
      fullName: "Jane Doe",
      phone: "(555) 123-4567",
      email: "jane@example.com",
      company: "Test Business",
      referralFriendName: "",
    });
  });

  it("passes the referring friend's name through to the Google Sheet record", async () => {
    const { POST } = await import("./route");

    await POST(makeRequest({ ...validPayload, referralFriendName: "John Smith" }));

    expect(recordLeadMock).toHaveBeenCalledWith(
      expect.objectContaining({ referralFriendName: "John Smith" })
    );
  });

  it("falls back to the raw businessId as the company when the business is unknown", async () => {
    const { POST } = await import("./route");

    await POST(makeRequest({ ...validPayload, businessId: "unknown-slug" }));

    expect(recordLeadMock).toHaveBeenCalledWith(
      expect.objectContaining({ company: "unknown-slug" })
    );
  });

  it("still returns ok when recording the lead in the Google Sheet fails", async () => {
    recordLeadMock.mockRejectedValue(new Error("sheets unavailable"));
    const { POST } = await import("./route");

    const res = await POST(makeRequest(validPayload));

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ ok: true });
    expect(console.error).toHaveBeenCalledWith(
      "Failed to record lead in Google Sheet:",
      expect.stringContaining("sheets unavailable")
    );
  });

  // Cloudflare's structured logging has been observed to drop an Error
  // object's own .message when it's logged directly (only the stack
  // survives), which hid the real cause of Google Sheets failures in
  // production. Logging a plain string built from the error's own fields
  // keeps that information visible regardless of how the platform
  // serializes Error instances.
  it("includes the Google API's response body in the logged sheet error, when present", async () => {
    const sheetError = Object.assign(new Error(""), {
      response: { data: { error: { message: "The caller does not have permission" } } },
    });
    recordLeadMock.mockRejectedValue(sheetError);
    const { POST } = await import("./route");

    const res = await POST(makeRequest(validPayload));

    expect(res.status).toBe(200);
    expect(console.error).toHaveBeenCalledWith(
      "Failed to record lead in Google Sheet:",
      expect.stringContaining("The caller does not have permission")
    );
  });

  it("redacts PII echoed back in the Google API's error response before logging", async () => {
    const sheetError = Object.assign(new Error(""), {
      response: {
        data: { error: { message: "Invalid row for jane@example.com" } },
      },
    });
    recordLeadMock.mockRejectedValue(sheetError);
    const { POST } = await import("./route");

    const res = await POST(makeRequest(validPayload));

    expect(res.status).toBe(200);
    const loggedArg = (console.error as ReturnType<typeof vi.fn>).mock.calls.find(
      (call) => call[0] === "Failed to record lead in Google Sheet:"
    )?.[1] as string;
    expect(loggedArg).not.toContain("jane@example.com");
    expect(loggedArg).toContain("[REDACTED]");
  });
});
