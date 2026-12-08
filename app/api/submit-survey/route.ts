import { NextResponse } from "next/server";
import { Resend } from "resend";
import { getBusinessName } from "@/lib/businesses";
import { formatSurveyEmail, sanitizeHeaderValue } from "@/lib/format-email";
import { recordLead } from "@/lib/google-sheets";
import { checkSubmitRateLimit } from "@/lib/submit-rate-limit";
import { surveySchema } from "@/lib/survey-schema";
import type { SurveyPayload } from "@/lib/survey-types";
import { verifyTurnstileToken } from "@/lib/turnstile";

// Cloudflare's structured logging has been observed to drop an Error
// object's own .message when it's passed to console.error directly (only
// the stack trace survives), which hid the real cause of Google Sheets
// failures in production. Logging a plain string built from the error's
// own fields — including the Google API's response body, where the actual
// reason (e.g. a permission error) usually lives — keeps that information
// visible regardless of how the platform serializes Error instances.
const EMAIL_PATTERN = /[^\s"']+@[^\s"']+\.[^\s"']+/g;

// The Google API's error payload can echo back submitted field values
// (e.g. "Invalid row for jane@example.com") verbatim. Redact anything that
// looks like an email address before it reaches logs/observability.
function redactPii(value: unknown): unknown {
  if (typeof value === "string") {
    return value.replace(EMAIL_PATTERN, "[REDACTED]");
  }
  if (Array.isArray(value)) {
    return value.map(redactPii);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, v]) => [key, redactPii(v)])
    );
  }
  return value;
}

function describeSheetError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const responseData = (error as { response?: { data?: unknown } }).response?.data;
  return JSON.stringify({
    name: error.name,
    message: error.message,
    responseData: redactPii(responseData),
    stack: error.stack,
  });
}

function isValidPayload(body: unknown): body is SurveyPayload {
  return surveySchema.safeParse(body).success;
}

export async function POST(request: Request) {
  const rateLimitKey =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-visitor-id") ??
    "unknown";
  if (!(await checkSubmitRateLimit(rateLimitKey))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid submission" }, { status: 400 });
  }

  if (!isValidPayload(body)) {
    return NextResponse.json({ error: "Invalid submission" }, { status: 400 });
  }

  if (body.acceptedTerms !== true) {
    return NextResponse.json(
      { error: "Terms of use must be accepted" },
      { status: 400 }
    );
  }

  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY;
  if (!turnstileSecret) {
    console.error("Missing TURNSTILE_SECRET_KEY env var");
    return NextResponse.json({ error: "Server not configured" }, { status: 500 });
  }

  const turnstileToken = (body as { turnstileToken?: unknown }).turnstileToken;
  if (typeof turnstileToken !== "string" || turnstileToken.length === 0) {
    return NextResponse.json({ error: "Verification failed" }, { status: 400 });
  }
  if (!(await verifyTurnstileToken(turnstileToken, turnstileSecret))) {
    return NextResponse.json({ error: "Verification failed" }, { status: 400 });
  }

  const businessName = getBusinessName(body.businessId) ?? body.businessId;

  const resendApiKey = process.env.RESEND_API_KEY;
  const destinationEmail = process.env.LEAD_DESTINATION_EMAIL;
  if (!resendApiKey || !destinationEmail) {
    console.error("Missing RESEND_API_KEY or LEAD_DESTINATION_EMAIL env vars");
    return NextResponse.json({ error: "Server not configured" }, { status: 500 });
  }

  const resend = new Resend(resendApiKey);
  const { error } = await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL ?? "QuoteScan <onboarding@resend.dev>",
    to: destinationEmail,
    subject: sanitizeHeaderValue(
      `New lead: ${body.primaryDriver.firstName} ${body.primaryDriver.lastName} (${businessName})`
    ),
    text: formatSurveyEmail(body, businessName),
  });

  if (error) {
    console.error("Resend error:", error);
    return NextResponse.json({ error: "Failed to send email" }, { status: 502 });
  }

  try {
    await recordLead({
      fullName: `${body.primaryDriver.firstName} ${body.primaryDriver.lastName}`,
      phone: body.primaryDriver.phone,
      email: body.primaryDriver.email,
      company: businessName,
      referralFriendName: body.referralFriendName,
    });
  } catch (sheetError) {
    console.error(
      "Failed to record lead in Google Sheet:",
      describeSheetError(sheetError)
    );
  }

  return NextResponse.json({ ok: true });
}
